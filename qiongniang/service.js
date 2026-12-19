/**
 * 琼酿换万金活动插件 - 协议客户端 + 服务 + 自动化逻辑（worker 侧）。
 *
 * 活动 2026-12-18 14:00 ~ 12-25 24:00：每日领黑布林种子 20017×24，
 * 黑布林果实 40017 投入酿造、逐轮到第 3 轮、分享后 1.5 倍出售得
 * 金豆豆 1005。每轮报价 total=floor(上轮 total×quotePrice/basePrice)
 * 逐轮取整（2026-12-19 抓包实证：50→55→66→72，分享×1.5=108）；
 * 小批量每轮小数被截掉、加成全丢（4 个三轮仍是 4），故自动酿造
 * 攒满 MIN_AUTO_BREW_BATCH 再投入，活动最后 24 小时清仓任意量。
 * 机制（用户定版）：小号种黑布林成熟等大号先偷，大号
 * 偷果实后酿造出售得金豆——收获本身不直接给金豆。
 *
 * 自动化两个开关（缺键默认开，宿主 DEFAULT_AUTOMATION 注册后关得住）：
 *   qiongniang_auto_claim_seed  每天自动领种子（已领不重复请求）
 *   qiongniang_auto_brew_sell   背包有黑布林自动全选投入、酿到第 3 轮、
 *                               分享出售；中断从当前轮次续完
 * 10 分钟一轮、步间隔 800ms、失败只记日志不盲目重试同一笔。
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');

const GROUP_ACTIVITY_ID = 2026121700;
const DAILY_ACTIVITY_ID = 2026121701;
const BREW_ACTIVITY_ID = 2026121702;
const SEED_ITEM_ID = 20017;
const FRUIT_ITEM_ID = 40017;
const REWARD_ITEM_ID = 1005;
const DAILY_GRANT_ID = 5;
const DAILY_SEED_COUNT = 24;
const OP_QUERY = 7;
const OP_CLAIM_SEED = 4;
const OP_START_BREW = 14;
const OP_CONTINUE_BREW = 15;
const OP_SELL_BREW = 16;
const SHARE_SOURCE = 32;
const SHARE_SCENE = 216;
const SHARED_SETTLEMENT_MODE = 2;
const ALREADY_CLAIMED_CODE = 1034014;
const ACTIVITY_BEGIN = 1797573600; // 2026-12-18 14:00 CST
const ACTIVITY_END = 1798214400;   // 2026-12-26 00:00 CST
const STEP_SPACER_MS = 800;
const MIN_AUTO_BREW_BATCH = 20;
const FLUSH_BEFORE_END_SEC = 24 * 3600;
const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const INITIAL_DELAY_MS = 190_000;
const CHECK_PHASE_MS = 5 * 60 * 1000;

function num(v) {
    if (v == null) return 0;
    if (typeof v === 'object' && typeof v.toNumber === 'function') {
        try { return v.toNumber(); } catch { return Number(v.toString()) || 0; }
    }
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

function toPlain(value) {
    if (value == null) return value;
    if (Buffer.isBuffer(value)) return value;
    if (value instanceof Uint8Array) return Buffer.from(value);
    if (typeof value === 'object' && typeof value.toNumber === 'function') {
        try { return value.toNumber(); } catch { return value.toString(); }
    }
    if (Array.isArray(value)) return value.map(toPlain);
    if (typeof value === 'object') {
        const out = {};
        for (const k of Object.keys(value)) out[k] = toPlain(value[k]);
        return out;
    }
    return value;
}

let cachedRoot = null;
function loadRoot(protoDir) {
    if (cachedRoot) return cachedRoot;
    const protobuf = require('protobufjs');
    const root = new protobuf.Root();
    const files = [path.join(protoDir, 'qiongniang.proto'), path.join(protoDir, 'share.proto'), path.join(protoDir, 'mall.proto')];
    for (const f of files) if (!fs.existsSync(f)) throw new Error(`琼酿协议文件缺失：${f}`);
    root.loadSync(files, { keepCase: true });
    root.resolveAll();
    cachedRoot = root;
    return root;
}

function defaultSendMsg() {
    try {
        const network = require('../../src/utils/network');
        if (network && typeof network.sendMsgAsync === 'function') return network.sendMsgAsync;
    } catch { /* 未装进宿主时走注入 */ }
    return null;
}

function createClient(options = {}) {
    const root = loadRoot(options.protoDir || path.join(__dirname, 'proto'));
    const sendMsg = options.sendMsg || defaultSendMsg();
    const lookup = (name) => root.lookupType(name);

    async function operate(requestType, payload, expectedErrorCodes) {
        if (!sendMsg) throw new Error('琼酿协议客户端未接通宿主连接');
        const reqType = lookup(requestType);
        const body = Buffer.from(reqType.encode(reqType.create(payload)).finish());
        // 宿主 sendMsgAsync(service, method, body, timeout, options)：
        // 第 4 参是超时毫秒，传对象会让定时器立即触发报请求超时。
        const { body: replyBody } = await sendMsg('gamepb.activitypb.ActivityService', 'Operate', body, 20000);
        if (!replyBody || replyBody.length === 0) return {};
        return toPlain(lookup('gamepb.activitypb.QnOperateReply').decode(replyBody));
    }

    return {
        query: () => operate('gamepb.activitypb.QnQueryRequest', {
            activity_id: BREW_ACTIVITY_ID, operate_type: OP_QUERY,
        }),
        // 日种子领取状态单独查日种子活动：主活动回包 field_22 不是
        // 领取标记。直查 cmd7 服务端回活动参数错误（2026-12-18
        // 实测），查询失败时上层按未领走领取尝试、已领错误码兜底。
        queryDailySeed: () => operate('gamepb.activitypb.QnQueryRequest', {
            activity_id: DAILY_ACTIVITY_ID, operate_type: OP_QUERY,
        }),
        claimSeed: () => operate('gamepb.activitypb.QnClaimSeedRequest', {
            activity_id: DAILY_ACTIVITY_ID, operate_type: OP_CLAIM_SEED,
            params: { grant_id: DAILY_GRANT_ID },
        }, [ALREADY_CLAIMED_CODE]),
        startBrew: (ingredients) => operate('gamepb.activitypb.QnStartBrewRequest', {
            activity_id: BREW_ACTIVITY_ID, operate_type: OP_START_BREW,
            params: { ingredients },
        }),
        continueBrew: () => operate('gamepb.activitypb.QnContinueBrewRequest', {
            activity_id: BREW_ACTIVITY_ID, operate_type: OP_CONTINUE_BREW, params: {},
        }),
        settleBrew: () => operate('gamepb.activitypb.QnSettleBrewRequest', {
            activity_id: BREW_ACTIVITY_ID, operate_type: OP_SELL_BREW,
            params: { settlement_mode: SHARED_SETTLEMENT_MODE },
        }),
        async reportShare() {
            if (!sendMsg) throw new Error('琼酿协议客户端未接通宿主连接');
            const reqType = lookup('gamepb.sharepb.QnReportShareRequest');
            const body = Buffer.from(reqType.encode(reqType.create({
                field_1: SHARE_SOURCE, field_4: SHARE_SCENE,
            })).finish());
            await sendMsg('gamepb.sharepb.ShareService', 'ReportShare', body);
        },
        async listSeedGoods() {
            if (!sendMsg) throw new Error('琼酿协议客户端未接通宿主连接');
            const reqType = lookup('gamepb.mallpb.QnGetMallListRequest');
            // 抓包实证：缺 is_manual_open/global_scene_id 时活动礼包
            // 10007/10008 不进列表、直购报商品不可购买。
            const body = Buffer.from(reqType.encode(reqType.create({
                slot_type: 5, is_manual_open: true, global_scene_id: 1,
            })).finish());
            const { body: replyBody } = await sendMsg('gamepb.mallpb.MallService', 'GetMallListBySlotType', body, 20000);
            const reply = lookup('gamepb.mallpb.QnGetMallListReply').decode(replyBody || []);
            const goodsType = lookup('gamepb.mallpb.QnMallGoods');
            return (reply.goods_list || []).map(raw => toPlain(goodsType.decode(raw)));
        },
        async purchaseGoods(goodsId, count = 1) {
            if (!sendMsg) throw new Error('琼酿协议客户端未接通宿主连接');
            const reqType = lookup('gamepb.mallpb.QnPurchaseRequest');
            const body = Buffer.from(reqType.encode(reqType.create({ goods_id: goodsId, count })).finish());
            const { body: replyBody } = await sendMsg('gamepb.mallpb.MallService', 'Purchase', body, 20000);
            return replyBody && replyBody.length
                ? toPlain(lookup('gamepb.mallpb.QnPurchaseReply').decode(replyBody)) : {};
        },
    };
}

/** 背包条目归一化：只认 id/count/uid。 */
function bagEntries(items) {
    return (Array.isArray(items) ? items : []).map(it => ({
        id: num(it && (it.id ?? it.item_id ?? it.itemId)),
        count: num(it && it.count),
        uid: num(it && it.uid),
    })).filter(it => it.id > 0 && it.count > 0);
}

function balanceOf(items, itemId) {
    return bagEntries(items).filter(it => it.id === itemId)
        .reduce((sum, it) => sum + it.count, 0);
}

/** 黑布林投入清单：按 uid 分组全选（uid 为 0 的条目无法投入，跳过）。 */
function fruitIngredients(items) {
    const byUid = new Map();
    for (const it of bagEntries(items)) {
        if (it.id !== FRUIT_ITEM_ID || it.uid <= 0) continue;
        byUid.set(it.uid, (byUid.get(it.uid) || 0) + it.count);
    }
    return [...byUid.entries()].map(([uid, count]) => ({ uid, count }));
}

/** 在活动组回包（含 children）里找带 qingmei_daily_seed 的节点。 */
function findDailySeedData(node) {
    if (!node || typeof node !== 'object') return {};
    if (node.qingmei_daily_seed) return node;
    for (const child of (Array.isArray(node.children) ? node.children : [])) {
        const found = findDailySeedData(child);
        if (found.qingmei_daily_seed) return found;
    }
    return {};
}

/** 查询回包 → 状态 DTO（纯函数）。 */
function projectState(reply, bagItems, nowSec, dailyReply) {
    const data = (reply && reply.data) || {};
    const activity = data.activity || {};
    const brew = data.qingmei_brew || {};
    // 领取状态只读日种子活动（2026121701）回包的
    // qingmei_daily_seed.claimed；主活动 field_22 不是领取标记。
    let dailyData = findDailySeedData((dailyReply && dailyReply.data) || {});
    if (!dailyData.qingmei_daily_seed) dailyData = findDailySeedData(data);
    const dailySeed = dailyData.qingmei_daily_seed || null;
    const claimed = !!(dailySeed && dailySeed.claimed);
    const currentRound = num(brew.current_round);
    const maxRounds = Math.max(1, num(brew.max_rounds) || 3);
    const started = num(brew.base_gold) > 0;
    const finished = !!brew.finished;
    const ingredients = fruitIngredients(bagItems);
    return {
        active: nowSec >= ACTIVITY_BEGIN && nowSec < ACTIVITY_END,
        beginTime: num(activity.begin_time) || ACTIVITY_BEGIN,
        endTime: num(activity.end_time) || ACTIVITY_END,
        // 今日种子
        seedClaimed: claimed,
        seedCount: num((dailyData.activity || {}).field_21) || num(activity.field_21) || DAILY_SEED_COUNT,
        seedItemId: SEED_ITEM_ID,
        // 我的材料
        fruitItemId: FRUIT_ITEM_ID,
        fruitBalance: balanceOf(bagItems, FRUIT_ITEM_ID),
        fruitIngredients: ingredients,
        rewardItemId: num(brew.reward_item_id) || REWARD_ITEM_ID,
        rewardBalance: balanceOf(bagItems, REWARD_ITEM_ID),
        // 酿造进度（不展示保底单价）
        started,
        finished,
        currentRound,
        maxRounds,
        baseGold: num(brew.base_gold),
        basePrice: num(brew.base_price),
        guaranteedPrice: num(brew.guaranteed_price),
        quotePrices: (Array.isArray(brew.quote_prices) ? brew.quote_prices : []).map(num),
        quoteTotals: (Array.isArray(brew.quote_totals) ? brew.quote_totals : []).map(num),
        autoBrewMinBatch: MIN_AUTO_BREW_BATCH,
    };
}

function createService(deps = {}) {
    const client = deps.client || createClient(deps);
    const getBagItems = typeof deps.getBagItems === 'function' ? deps.getBagItems : async () => [];
    const nowSec = typeof deps.nowSec === 'function'
        ? deps.nowSec : () => Math.floor(Date.now() / 1000);
    const log = typeof deps.log === 'function' ? deps.log : () => {};
    // 本地日键按账号隔离：服务端 claimed 为准，本地只防同日重复请求
    // 刷日志；拿不到账号键时不用本地缓存，宁可多查服务端也不串号。
    const claimedDateKeyByAccount = new Map();
    const boughtDateKeyByAccount = new Map();
    const getAccountKey = typeof deps.getAccountKey === 'function'
        ? deps.getAccountKey : () => '';
    function claimedDateKey() {
        const key = String(getAccountKey() || '');
        return key ? (claimedDateKeyByAccount.get(key) || '') : '';
    }
    function markClaimedToday() {
        const key = String(getAccountKey() || '');
        if (key) claimedDateKeyByAccount.set(key, dateKey());
    }

    function dateKey() {
        const d = new Date(nowSec() * 1000 + 8 * 3600 * 1000);
        return d.toISOString().slice(0, 10);
    }

    async function getState() {
        // 同一 Operate 方法顺序查，避免并发回包串扰。
        const reply = await client.query();
        let dailyReply = null;
        if (typeof client.queryDailySeed === 'function') {
            try { dailyReply = await client.queryDailySeed(); } catch { dailyReply = null; }
        }
        let bag = [];
        try { bag = await getBagItems(); } catch { bag = []; }
        const state = projectState(reply, bag, nowSec(), dailyReply);
        if (!state.seedClaimed && claimedDateKey() === dateKey()) state.seedClaimed = true;
        return state;
    }

    async function claimSeed() {
        try {
            const reply = await client.claimSeed();
            markClaimedToday();
            const rewards = (Array.isArray(reply.rewards) ? reply.rewards : [])
                .map(r => ({ itemId: num(r.id), count: num(r.count) }));
            return { claimed: true, alreadyClaimed: false, rewards };
        } catch (error) {
            const code = num(error && error.code);
            if (code === ALREADY_CLAIMED_CODE || String(error && error.message || '').includes(String(ALREADY_CLAIMED_CODE))) {
                markClaimedToday();
                return { claimed: true, alreadyClaimed: true, rewards: [] };
            }
            throw error;
        }
    }

    /**
     * 酿造出售全流程（可中断续完）：未开始且背包有果实→全选投入；
     * 已开始未满轮→逐轮继续到 maxRounds；满轮/已完成→分享上报后出售。
     * 每步后重查状态，不用旧快照推进；步间隔 800ms。
     */
    async function brewAndSell(pause, options = {}) {
        const wait = typeof pause === 'function' ? pause : (ms) => new Promise(r => setTimeout(r, ms));
        const minBatch = Math.max(0, num(options.minBatch));
        let state = await getState();
        const actions = [];
        if (!state.started && !state.finished) {
            if (!state.fruitIngredients.length) return { actions, state, skipped: 'no-fruit' };
            const total = state.fruitIngredients.reduce((s, i) => s + i.count, 0);
            // 自动攒批：未满门槛不投入（逐轮取整会吃掉小批量加成）；
            // 已开始的酿造不受门槛影响，照常续完。手动调用 minBatch=0。
            if (total < minBatch) return { actions, state, skipped: 'accumulating', fruitTotal: total, minBatch };
            await client.startBrew(state.fruitIngredients);
            await wait(STEP_SPACER_MS);
            state = await getState();
            actions.push(`投入黑布林×${total}开始酿造（baseGold=${state.baseGold} basePrice=${state.basePrice} 保底=${state.guaranteedPrice} quoteTotals=${state.quoteTotals.join('/') || '-'}）`);
        }
        let guard = 0;
        while (state.started && !state.finished && state.currentRound < state.maxRounds && guard < 6) {
            guard++;
            await client.continueBrew();
            await wait(STEP_SPACER_MS);
            state = await getState();
            actions.push(`继续酿造到第${state.currentRound}轮（quotePrices=${state.quotePrices.join('/') || '-'} quoteTotals=${state.quoteTotals.join('/') || '-'}）`);
        }
        if (state.started || state.finished) {
            await client.reportShare();
            await wait(STEP_SPACER_MS);
            const reply = await client.settleBrew();
            const settlement = reply.qingmei_settlement || {};
            const rewards = (Array.isArray(reply.rewards) ? reply.rewards : [])
                .map(r => ({ itemId: num(r.id), count: num(r.count) }));
            actions.push(`分享出售（mode=${num(settlement.settlement_mode)} 分享前quoteTotals=${state.quoteTotals.join('/') || '-'}）得金豆豆×${num(settlement.total_gold) || (rewards[0] && rewards[0].count) || 0}`);
            state = await getState();
            return { actions, state, settlement: { totalGold: num(settlement.total_gold), rewards } };
        }
        return { actions, state };
    }

    /** 一轮自动化：开关缺键默认开。 */
    async function runTick(automation, pause) {
        const cfg = automation || {};
        const claimOn = cfg.qiongniang_auto_claim_seed !== false;
        const buyOn = cfg.qiongniang_auto_buy_seed !== false;
        const brewOn = cfg.qiongniang_auto_brew_sell !== false;
        if (!claimOn && !brewOn && !buyOn) return { skipped: 'disabled' };
        const now = nowSec();
        if (now < ACTIVITY_BEGIN || now >= ACTIVITY_END) return { skipped: 'inactive' };
        const result = { actions: [] };
        let state = await getState();
        if (claimOn && !state.seedClaimed && claimedDateKey() !== dateKey()) {
            const r = await claimSeed();
            result.actions.push(r.alreadyClaimed ? '今日种子已领' : '领取黑布林种子');
            log('活动', `琼酿换万金：${result.actions[result.actions.length - 1]}`, { module: 'activity' });
            state = await getState();
        }
        if (buyOn) {
            try {
                const r = await buySeedPack();
                if (r.bought) {
                    result.actions.push('商店购买黑布林种子×12（60点券）');
                    log('活动', '琼酿换万金：商店购买黑布林种子×12（60点券）', { module: 'activity' });
                }
            } catch (error) {
                log('活动', `琼酿换万金：商店买种子失败: ${(error && error.message) || error}`, { module: 'activity' });
            }
        }
        if (brewOn && (state.started || state.finished || state.fruitIngredients.length)) {
            const minBatch = now >= ACTIVITY_END - FLUSH_BEFORE_END_SEC ? 1 : MIN_AUTO_BREW_BATCH;
            const r = await brewAndSell(pause, { minBatch });
            for (const a of r.actions) {
                result.actions.push(a);
                log('活动', `琼酿换万金：${a}`, { module: 'activity' });
            }
            result.state = r.state;
        } else {
            result.state = state;
        }
        return result;
    }

    // 商店自动买种子：只买点券礼包 10007（60点券/12颗/每日限1，
    // 抓包实证）；钻石礼包 10008（60钻石/限6）不自动买。
    // 买前核对列表价格/货币/限购已购数，任一不符不买。
    async function buySeedPack() {
        if (typeof client.listSeedGoods !== 'function') return { skipped: 'no-mall' };
        const key = String(getAccountKey() || '');
        if (key && boughtDateKeyByAccount.get(key) === dateKey()) return { skipped: 'bought-today' };
        const allGoods = await client.listSeedGoods();
        log('活动', `琼酿换万金：商店列表 ${allGoods.map(g => num(g.goods_id)).join(',')}`, { module: 'activity' });
        const goods = allGoods.find(g => num(g.goods_id) === 10007);
        if (goods) {
            const price = goods.price || {};
            const limit = goods.limit || {};
            if (num(price.id) !== 1002 || num(price.count) > 60) return { skipped: 'price-changed' };
            if (num(limit.limit_count) > 0 && num(limit.bought_num) >= num(limit.limit_count)) {
                return { skipped: 'limit-reached' };
            }
        }
        // farm1 slot5 列表实测缺 10007/10008（抓包列表有、type=5），
        // 疑活动礼包被客户端版本/平台过滤。列表缺失时按抓包价直购
        // 兜底：服务端每日限1兜底防重复扣费，本地日键防同日重试。
        try {
            await client.purchaseGoods(10007, 1);
        } catch (error) {
            if (key) boughtDateKeyByAccount.set(key, dateKey());
            throw error;
        }
        if (key) boughtDateKeyByAccount.set(key, dateKey());
        return { bought: true, goodsId: 10007, cost: 60, currencyId: 1002, seeds: 12, direct: !goods };
    }

    return { getState, claimSeed, brewAndSell, buySeedPack, runTick, client };
}

function safeRequire(p) {
    try { return require(p); } catch { return null; }
}

function createAutomation(ctx) {
    let service = null;
    const getAutomation = typeof ctx.getAutomation === 'function' ? ctx.getAutomation : () => ({});
    const log = (tag, msg, meta) => {
        if (ctx && typeof ctx.log === 'function') ctx.log(tag, msg, meta);
    };

    function getService() {
        if (service) return service;
        const warehouse = safeRequire('../../src/services/warehouse');
        const getBagItems = async () => {
            // 宿主 ctx.game.getBagItems 是 warehouse 的提取器
            // getBagItems(bagReply)，无参调用恒返回 []（2026-12-18
            // 实测果实/金豆余额恒 0、酿造看不到果实）；必须先
            // getBag() 拿回包再提取。
            if (ctx && ctx.game && typeof ctx.game.getBag === 'function'
                && typeof ctx.game.getBagItems === 'function') {
                return ctx.game.getBagItems(await ctx.game.getBag());
            }
            if (warehouse && typeof warehouse.getBag === 'function') {
                const bag = await warehouse.getBag();
                return warehouse.getBagItems ? warehouse.getBagItems(bag) : ((bag && bag.items) || []);
            }
            return [];
        };
        service = createService({
            getBagItems, log,
            getAccountKey: () => (ctx.env && typeof ctx.env.accountId === 'function'
                ? ctx.env.accountId() : ''),
        });
        return service;
    }

    function isEnabled() {
        const cfg = getAutomation() || {};
        return cfg.qiongniang_auto_claim_seed !== false || cfg.qiongniang_auto_brew_sell !== false || cfg.qiongniang_auto_buy_seed !== false;
    }

    async function runTick() {
        if (!ctx || typeof ctx.isReady !== 'function' || !ctx.isReady()) return;
        if (!isEnabled()) { stopTimer(); return; }
        const runOnce = async () => {
            try {
                await getService().runTick(getAutomation() || {});
            } catch (error) {
                log('活动', `琼酿换万金自动化本轮异常: ${(error && error.message) || error}`, {
                    module: 'activity', event: '琼酿自动', result: 'error',
                });
            }
        };
        const lock = ctx.lock;
        if (lock && typeof lock === 'function') await lock('qiongniang', runOnce);
        else if (lock && typeof lock.runExclusive === 'function') await lock.runExclusive('qiongniang', runOnce);
        else await runOnce();
    }

    function startTimer() {
        if (!ctx || typeof ctx.isReady !== 'function' || !ctx.isReady()) return;
        if (!isEnabled()) { stopTimer(); return; }
        if (!ctx.scheduler) return;
        if (typeof ctx.scheduler.has === 'function' && ctx.scheduler.has('qiongniang_interval')) return;
        ctx.scheduler.clear('qiongniang_initial');
        ctx.scheduler.clear('qiongniang_interval');
        ctx.scheduler.setTimeoutTask('qiongniang_initial', INITIAL_DELAY_MS, () => {
            runTick().catch(() => null);
        });
        ctx.scheduler.setIntervalTask('qiongniang_interval', CHECK_INTERVAL_MS, () => {
            runTick().catch(() => null);
        }, { phaseMs: CHECK_PHASE_MS });
    }

    function stopTimer() {
        if (ctx && ctx.scheduler) {
            ctx.scheduler.clear('qiongniang_initial');
            ctx.scheduler.clear('qiongniang_interval');
        }
    }

    const api = {
        qiongniangGetState: () => getService().getState(),
        qiongniangClaimSeed: () => getService().claimSeed(),
        qiongniangBrewSell: () => getService().brewAndSell(),
        qiongniangRunTick: () => runTick().then(() => ({ ok: true })),
    };

    return {
        automation: {
            startSweepTimer: startTimer,
            stopSweepTimer: stopTimer,
            dispose: stopTimer,
            getAutomation,
            api,
            runTick,
            isEnabled,
        },
        api,
        runTick,
        startTimer,
        stopTimer,
        dispose: stopTimer,
        getService,
    };
}

module.exports = {
    createClient,
    createService,
    createAutomation,
    projectState,
    fruitIngredients,
    balanceOf,
    GROUP_ACTIVITY_ID,
    DAILY_ACTIVITY_ID,
    BREW_ACTIVITY_ID,
    SEED_ITEM_ID,
    FRUIT_ITEM_ID,
    REWARD_ITEM_ID,
    ACTIVITY_BEGIN,
    ACTIVITY_END,
    CHECK_INTERVAL_MS,
    MIN_AUTO_BREW_BATCH,
    FLUSH_BEFORE_END_SEC,
};
