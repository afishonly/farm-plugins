/**
 * 川蜀纪行 · 宠物旅行自动化（worker 侧）。
 *
 * 设计约束（与宿主其它自动任务一致）：
 *   - 一轮串行、步间隔 800ms，整轮挂进 automation-lock 的同一把全局锁。
 *   - 只在服务端明确给出的状态上发写请求：结算待领才领结算、有 state=1 的信才领信、
 *     战令有可领档才领、没有任何狗在旅行（dog.state=2）才出发。
 *   - 每次写完重读一次旅行状态，绝不用旧快照继续判断下一笔。
 *   - 单轮写入有上限、失败只记日志不重试同一笔；跳过原因按天去重，避免 10 分钟一轮刷满日志。
 *   - 活动过期（now > endTime）时不跑，且停掉定时器。
 *
 * 狗的「旅行加点」= 狗配置的 speed（界面「旅行加快 +X%」= speed/100），
 * 按降序依次选中；守护中的高加点狗先收回，再从高到低找出游狗，出发后让另一只狗看守。
 * 休息中的狗（state=3 或 restRemainingSec>0）一律不能出游。
 */
'use strict';

const { createTravelClient } = require('./travel-client');
const { createTravelService, ACTIVITY_BEGIN, ACTIVITY_END } = require('./service');

const TRAVEL_CHECK_INTERVAL_MS = 10 * 60 * 1000;
/** 与节令 19 / 神秘商人 37 / 稀有商店 7 分钟的相位错开。 */
const TRAVEL_CHECK_PHASE_MS = 3 * 60 * 1000;
/** 首跑避开登录后 150s 的节令/密友首跑。 */
const TRAVEL_INITIAL_DELAY_MS = 170_000;
const STEP_SPACER_MS = 800;
const MAX_LETTER_CLAIMS_PER_TICK = 5;

/** 食物商店货币 → 允许自动购买的开关。1001 金币 / 1002 点券 / 1004 钻石。 */
const CURRENCY_SWITCH = {
    '1001': 'travel_auto_buy_allow_gold',
    '1002': 'travel_auto_buy_allow_coupon',
    '1004': 'travel_auto_buy_allow_diamond',
};
const CURRENCY_NAME_SWITCH = {
    '金币': 'travel_auto_buy_allow_gold',
    '点券': 'travel_auto_buy_allow_coupon',
    '钻石': 'travel_auto_buy_allow_diamond',
};

const TRAVEL_AUTOMATION_KEYS = [
    'travel_auto_claim_letter',
    'travel_auto_claim_settle',
    'travel_auto_claim_pass',
    'travel_auto_start_trip',
    'travel_auto_claim_book_progress',
    'travel_auto_activate_collection',
    'travel_auto_claim_collection_score',
];
// 图鉴进度/藏品激活是低频动作，读快照本身要打 GetCardBook/GetCollections，
// 30 分钟节流一次，避免每 10 分钟一轮都读。
const COLLECT_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const MAX_BOOK_PROGRESS_CLAIMS_PER_TICK = 5;
const MAX_COLLECTION_ACTIVATIONS_PER_TICK = 6;

/**
 * 同游联动：小号（inviter）比熊出发后邀请大号，大号（rider）蹭车。
 * 角色与 uid 配置在宿主 automation 配置里（活动页同游标签设置）：
 *   travel_companion_role        none | inviter | rider
 *   travel_companion_target_uid  inviter 要邀请的大号 uid
 *   travel_companion_whitelist   rider 只接这些小号 uid（逗号分隔）
 * 大号比熊永不派；护主犬在守护（刷礼盒）或 20 点后不派，晚间确保回看护位，
 * 保证 23:58 前在位、0 点礼盒不受影响。各小号独立跑，休息周期自然错开。
 */
const BICHON_NAME = '比熊犬';
const GUARD_DOG_NAME = '护主犬';
// 发车犬种：标识或中文狗名都认（与 dog_pref 的中文命名一致）。
// 空 = 比熊（小号默认）；guard = 护主犬（大号）；其余犬种自由活动发车，
// 不参与无缝排班留车（留车只对比熊发车生效）。
// any = 任意狗随意出发（2026-12-27 用户定，其它小号）：哪只歇够派哪只，
// 但比熊/护主犬不派、留在家看护；配对蹭车方同样配 any 时接任意时长的车。
const ANY_DEPART_DOG = '任意犬';
const DEPART_DOG_ALIASES = {
    guard: GUARD_DOG_NAME,
    bichon: BICHON_NAME,
    shepherd: '牧羊犬',
    spot: '斑点狗',
    spotted: '斑点狗',
    corgi: '柯基',
    rural: '田园犬',
    native: '田园犬',
    any: ANY_DEPART_DOG,
    free: ANY_DEPART_DOG,
    '任意': ANY_DEPART_DOG,
    '随意': ANY_DEPART_DOG,
};
function resolveDepartDogName(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return BICHON_NAME;
    return DEPART_DOG_ALIASES[raw.toLowerCase()] || raw;
}
function isAnyDepartDog(automation) {
    if (!automation) return false;
    if (resolveDepartDogName(automation.travel_companion_depart_dog) === ANY_DEPART_DOG) return true;
    // 宿主 store 对 depart_dog 只放行 bichon/guard，any 会被清成空；
    // dog_pref 是自由字符串，any 标记写在那里也能存住（免重启面板改宿主）。
    const pref = String(automation.travel_companion_dog_pref || '');
    return pref.split(/[,，、\s]+/).some((row) => ['any', 'free', '任意', '随意'].includes(row.trim().toLowerCase()));
}
const GUARD_LOCK_HOUR = 20;

function companionRole(automation) {
    const role = automation && automation.travel_companion_role;
    return role === 'inviter' || role === 'rider' || role === 'both' ? role : 'none';
}

const COMPANION_CONFIG_KEYS = [
    'travel_companion_role',
    'travel_companion_target_uid',
    'travel_companion_whitelist',
    'travel_companion_depart_dog',
    'travel_companion_depart_first',
    'travel_companion_dog_pref',
    'travel_companion_seamless',
];

/**
 * 配置自检：宿主 store.js 若缺双角色键，保存/归一化会把 role 冲成 none、
 * 小号走单人出发不邀请（2026-12-12 两次实证）。role 为 none/缺失/非法但
 * 其他同游键还有值，基本就是配置被冲，告警出来而不是静默单人跑。
 * 返回告警文案数组（空 = 正常），纯函数便于单测。
 */
function checkCompanionConfig(automation) {
    const warnings = [];
    if (!automation || typeof automation !== 'object') return warnings;
    const role = companionRole(automation);
    const hasValue = (key) => {
        const value = automation[key];
        return value === true || (typeof value === 'string' && value.trim() !== '');
    };
    if (role === 'none') {
        const leftovers = COMPANION_CONFIG_KEYS.slice(1).filter(hasValue);
        if (leftovers.length) {
            warnings.push(`同游配置可能被冲：travel_companion_role=${JSON.stringify(automation.travel_companion_role ?? null)}`
                + ` 但 ${leftovers.join('、')} 还有值，本轮不会按同游角色跑，请核对宿主 store.js 双角色键`);
        }
        return warnings;
    }
    if ((role === 'inviter' || role === 'both') && !hasValue('travel_companion_target_uid')) {
        warnings.push(`同游配置不完整：role=${role} 但 travel_companion_target_uid 为空，出发后邀请不到人`);
    }
    const departDog = automation.travel_companion_depart_dog;
    if (departDog != null && typeof departDog !== 'string') {
        warnings.push(`同游配置异常：travel_companion_depart_dog=${JSON.stringify(departDog)} 应为犬种标识或狗名`);
    }
    return warnings;
}

// 配置告警按天去重（进程内）：10 分钟一轮不刷屏，配置修好前每天提醒一次。
const configWarnLogged = new Set();

/**
 * 收到的邀请不带邀请人狗种，只能按整段行程时长推断：4h 食物下
 * 比熊/护主犬（speed 500）整段约 2h58m，柯基（200）约 3h20m 起。
 * 比熊/护主犬旅行加快 +5%，4h 食物整段约 3h48m；超过 3h50m 的不是比熊/护主犬的车，不接。
 */
const FAST_CAR_MAX_DURATION_SEC = 3 * 3600 + 50 * 60;
function isFastCarInvite(invite) {
    const duration = number(invite && invite.durationSec);
    return duration > 0 && duration <= FAST_CAR_MAX_DURATION_SEC;
}

/**
 * 收到的邀请 state 是车主行程状态，不是待处理标记：2026-12-13 实测
 * 1/3/4/8/9 都是可上车的邀请，白名单逐个加已经漏了三次（4、8、9）。
 * received 列表里出现的邀请一律视为待处理，不再按 state 过滤；
 * 上车 companion_flag 必须原样填这个 state，填 1 会报邀请失效。
 * 失效邀请由服务端拒绝后逐张试下一张，白名单/时长/55 分钟上车点
 * 等其他过滤条件不变。
 */
// 用户定：小号发车 55 分钟后大号上车（同游窗口出发后 1 小时），不抢早。
// 按发车 elapsed 算，不按倒计时（各种 buff 会缩进旅行时间，倒计时不准）。
// field6 = 邀请已等待秒数 ≈ 发车后秒数。
const BOARD_AFTER_DEPART_SEC = 55 * 60;
const SEAMLESS_SLOTS = 2;
// 发车点前多久开始精确排 tick；hold 本身不限等待时长（见 runInviter）。
const SEAMLESS_SCHEDULE_WINDOW_SEC = 75 * 60;
// 宿主 worker ctx 把账号 id 放在 ctx.env.accountId()（FARM_ACCOUNT_ID），
// 不是 ctx.accountId。读错位置会让所有号共用空身份 claim 名额：
// 第一个号 claim('') 后其余号 includes('') 全判已占名额，一起 hold 到发车点。
function resolveAccountId(ctx) {
    try {
        if (ctx && ctx.env && typeof ctx.env.accountId === 'function') return String(ctx.env.accountId() || '');
        if (ctx && typeof ctx.accountId === 'function') return String(ctx.accountId() || '');
    } catch { /* 身份读不到按空处理，claim 会拒绝空身份 */ }
    return '';
}
// 排班发车点 = 上一环（大号）结束前 55 分钟。上一环还在路上就一直算数：
// 不设等待上限、不看状态新鲜度——2026-12-14 属于就是因为发车点还差
// 2 小时多、旧逻辑判「不用留车」直接放行，比熊歇够就单人跑了，
// 下一环在邀请窗口内根本空不出来。状态过期（大号掉线没刷新）时
// 下一环同样上不了车，更不能放行；等 riderEnd 过去自然解除 hold。
function seamlessDepartAt(rider, nowSec) {
    if (!rider || number(rider.riderEnd) <= nowSec) return 0;
    return number(rider.riderEnd) - BOARD_AFTER_DEPART_SEC;
}
// 大号（rider，或 both 且 depart_first）每轮把自己的结束时间写进共享文件，
// 小号发车前据此留车排班。邀请方绝不能写，会把大号的结束时间冲掉。
function publishRiderState(deps, state, ctx) {
    if (!deps.seamless || typeof deps.seamless.writeRider !== 'function') return;
    try {
        const end = isTraveling(state) ? number(state && state.trip && state.trip.endTime) : 0;
        // 循环：护主犬发车这轮留 2 个小号备着，搭车轮留 1 个就够。
        const guard = findDogByName(state, GUARD_DOG_NAME);
        const slots = guard && (guard.busy === true || number(guard.state) === 2) ? 2 : 1;
        deps.seamless.writeRider(end, ctx.serverTimeSec(), slots);
    } catch { /* 写排班状态失败不阻塞接车 */ }
}
const BOARD_MAX_REMAINING_SEC = 2 * 3600 + 45 * 60;
function inviteRemainingSec(invite) {
    const duration = number(invite && invite.durationSec);
    const elapsed = number(invite && invite.field6);
    return duration > 0 ? duration - elapsed : 0;
}
function isPendingReceivedInvite(invite) {
    return number(invite && invite.state) > 0;
}

/**
 * 接车排序：上车窗口是出发后 1 小时，优先上窗口最紧（最早出发/最早过期）
 * 的车。实测邀请不带时间字段，此时保持服务端顺序（稳定排序不打乱）。
 */
function sortReceivedInvites(invites) {
    const urgency = (row) => {
        const expire = number(row && (row.expireTime ?? row.deadline));
        if (expire > 0) return expire;
        const begin = number(row && (row.beginTime ?? row.invitedAt ?? row.createdAt));
        if (begin > 0) return begin + 60 * 60;
        const remaining = number(row && row.remainingSec);
        if (remaining > 0) return remaining;
        return Number.POSITIVE_INFINITY;
    };
    return (Array.isArray(invites) ? invites : [])
        .map((row, index) => ({ row, index, key: urgency(row) }))
        .sort((a, b) => (a.key - b.key) || (a.index - b.index))
        .map((entry) => entry.row);
}

/**
 * 同一面板多账号在同一进程里跑自动化，用进程内登记表记每趟车
 * （按邀请码）已经上车的犬种，蹭车选狗时优先选车上没有的种类。
 * 手动上车的狗登记不到，凑犬种是尽力而为，不影响上车本身。
 */
const carSpeciesRegistry = new Map();
function recordCarSpecies(inviteCode, dogName) {
    if (!inviteCode || !dogName) return;
    let entry = carSpeciesRegistry.get(inviteCode);
    if (!entry) {
        entry = { species: new Set(), expiresAt: Date.now() + 6 * 3600 * 1000 };
        carSpeciesRegistry.set(inviteCode, entry);
    }
    entry.species.add(dogName);
    if (carSpeciesRegistry.size > 64) {
        for (const [key, value] of carSpeciesRegistry) {
            if (value.expiresAt < Date.now()) carSpeciesRegistry.delete(key);
        }
    }
}
function carSpecies(inviteCode) {
    const entry = inviteCode ? carSpeciesRegistry.get(inviteCode) : null;
    return entry ? entry.species : new Set();
}

function parseUidList(value) {
    return String(value == null ? '' : value).split(/[^\d]+/).filter(Boolean);
}

/** 服务器时间（epoch 秒）对应的北京时间小时，护主犬 20 点锁定按此判。 */
function beijingHour(serverTimeSec) {
    const sec = Number(serverTimeSec) || Math.floor(Date.now() / 1000);
    return new Date((sec + 8 * 3600) * 1000).getUTCHours();
}

function isTravelAutomationEnabled(automation) {
    return !!automation && automation.travel_auto_enabled === true
        && (TRAVEL_AUTOMATION_KEYS.some((key) => automation[key] === true)
            || companionRole(automation) !== 'none');
}

function isActivityActive(nowSec) {
    const now = Number(nowSec) || Math.floor(Date.now() / 1000);
    return now >= ACTIVITY_BEGIN && now <= ACTIVITY_END;
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function number(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

// 是否已有旅行中：狗状态 state=2 是权威判据，行程剩余时间做兜底。
// 不能用 trip.status 判——它是行程序号（第 1 次=1、第 2 次=2，领完结算=0），
// 归家待结算时仍保留上一次的序号。settlePending 由服务层按结算单算好下发。
function isTraveling(state) {
    return ((state && state.dogs) || []).some((dog) => dog && (dog.busy === true || number(dog.state) === 2))
        || number(state && state.trip && state.trip.remainingSec) > 0;
}

/** 按旅行加点降序（同分按 id 降序，与配置表里越靠后的狗越高级一致）。 */
function rankTravelDogs(dogs) {
    return (Array.isArray(dogs) ? dogs : [])
        .filter((dog) => dog && dog.unlocked === true)
        .slice()
        .sort((a, b) => number(b.speedBonus) - number(a.speedBonus)
            || number(b.speed) - number(a.speed)
            || number(b.id) - number(a.id));
}

/**
 * 是否还在休息：休息结束时间戳是权威值。实测两种不一致都存在——
 * state 先归 0 而倒计时还没走完（大号田园犬），以及倒计时走完
 * （restEndTime 已过、restRemainingSec=0）但 state 仍停在 3 不翻回
 * （失忆1 比熊 2026-12-12 22:08 歇够后 state 一直是 3，按旧判定
 * 永远判 no-dog 出不了发）。故：倒计时 >0 必在休息；state=3 且
 * 没有休息结束时间戳时无法确认歇够，仍按休息；state=3 但结束
 * 时间戳已过则视为已歇够。
 */
function isResting(dog) {
    if (number(dog.restRemainingSec) > 0) return true;
    if (dog.resting === true || number(dog.state) === 3) {
        return !(number(dog.restEndTime) > 0);
    }
    return false;
}

/** 能出游的狗：已解锁、状态空闲（或休息已歇够）、不疲劳、不在守护。 */
function canTravel(dog) {
    if (!dog || dog.unlocked !== true) return false;
    if (dog.busy === true || number(dog.state) === 2) return false;
    if (isResting(dog)) return false;
    if (dog.fatigued === true || number(dog.state) === 4) return false;
    if (dog.guarding === true) return false;
    return number(dog.state) === 0 || number(dog.state) === 3;
}

/** 能看护的狗：除出游狗之外、已解锁且不在旅行/休息/疲劳中的空闲狗。 */
function canGuard(dog, tripDogId) {
    if (!dog || dog.unlocked !== true || String(dog.id) === String(tripDogId)) return false;
    if (dog.busy === true || number(dog.state) === 2) return false;
    if (isResting(dog)) return false;
    if (dog.fatigued === true || number(dog.state) === 4) return false;
    return number(dog.state) === 0 || number(dog.state) === 3;
}

/** 已解锁的高等级食物优先；库存为 0 时只在允许该货币购买时作为候选。 */
function pickTravelFood(state, automation) {
    const foods = ((state && state.foods) || [])
        .filter((food) => food && food.unlocked === true)
        .slice()
        .sort((a, b) => number(b.level) - number(a.level)
            || number(b.unlockLevel) - number(a.unlockLevel)
            || number(b.rarity) - number(a.rarity)
            || number(b.id) - number(a.id));
    for (const food of foods) {
        if (number(food.owned) > 0) return food;
        if (!automation || automation.travel_auto_buy_food !== true) continue;
        if (!food.shop || !(food.shop.goodsId || food.shop.goods_id)) continue;
        const switchKey = CURRENCY_SWITCH[String((food.shop && food.shop.currency_id) || '')]
            || CURRENCY_NAME_SWITCH[String(food.currency || '')];
        if (switchKey && automation[switchKey] === true) return food;
    }
    return null;
}

/** 玩具只从有库存的里挑，优先稀有度高的；全没库存就返回 null（不带玩具出发）。 */
function pickTravelToy(state) {
    return (((state && state.toys) || [])
        .filter((toy) => toy && number(toy.count) > 0)
        .slice()
        .sort((a, b) => number(b.rarity) - number(a.rarity) || number(b.id) - number(a.id))[0]) || null;
}

/**
 * 蹭车食物：行程时长由车头决定，大号带什么不影响，选最便宜的已解锁食物；
 * 没库存时只在允许该货币购买时作为候选（与 pickTravelFood 同口径）。
 */
function pickCheapestFood(state, automation) {
    const foods = ((state && state.foods) || [])
        .filter((food) => food && food.unlocked === true)
        .slice()
        .sort((a, b) => number(a.level) - number(b.level)
            || number(a.price) - number(b.price)
            || number(a.id) - number(b.id));
    for (const food of foods) {
        if (number(food.owned) > 0) return food;
        if (!automation || automation.travel_auto_buy_food !== true) continue;
        if (!food.shop || !(food.shop.goodsId || food.shop.goods_id)) continue;
        const switchKey = CURRENCY_SWITCH[String((food.shop && food.shop.currency_id) || '')]
            || CURRENCY_NAME_SWITCH[String(food.currency || '')];
        if (switchKey && automation[switchKey] === true) return food;
    }
    return null;
}

/**
 * 大号接车狗：排除比熊（永不派）；护主犬在守护（刷礼盒）或 20 点后排除，
 * 20 点前空闲可派。其余按旅行加点降序选最好的空闲狗。
 * canTravel 本就排除守护中，这里对护主犬再显式判一次，防状态字段口径变化。
 */
function pickRiderDog(state, hour, options = {}) {
    const prefNames = Array.isArray(options.prefNames) ? options.prefNames : [];
    const onCar = options.onCarSpecies instanceof Set ? options.onCarSpecies : new Set();
    const usable = (dog, allowBichon) => {
        if (!canTravel(dog)) return false;
        if (dog.name === BICHON_NAME && !allowBichon) return false;
        if (dog.name === GUARD_DOG_NAME && dog.guarding === true) return false;
        return true;
    };
    const ranked = rankTravelDogs(state && state.dogs);
    // 1) 配置的优先顺序（大号柯基>斑点；指定带比熊的小号把比熊写进优先表）。
    for (const name of prefNames) {
        const dog = ranked.find((row) => row.name === name && usable(row, true));
        if (dog) return dog;
    }
    // 2) 车上还没有的犬种，凑齐种类。
    const fresh = ranked.find((dog) => usable(dog, false) && !onCar.has(dog.name));
    if (fresh) return fresh;
    // 3) 自己的狗车上都有了，随便哪只都上车。
    return ranked.find((dog) => usable(dog, false)) || null;
}

function parseDogPref(value) {
    return String(value == null ? '' : value).split(/[,，、\s]+/).map((row) => row.trim()).filter(Boolean);
}

function findDogByName(state, name) {
    return ((state && state.dogs) || []).find((dog) => dog && dog.unlocked === true && dog.name === name) || null;
}

// 一轮自动化；依赖全部注入，便于单测且不直接绑定 worker。
async function runTravelAutomation(automation, deps) {
    const {
        getTravelActivity,
        getTravelPass,
        claimTravelLetter,
        claimTravelSettle,
        claimTravelPass,
        buyTravelFood,
        placeTravelItem,
        withdrawTravelDog,
        deployTravelDog,
        sendTravelInvite,
        getServerTimeSec,
        log,
        sleep: pause = sleep,
    } = deps;

    const todayKey = () => new Date((number(typeof getServerTimeSec === 'function' ? getServerTimeSec() : Date.now() / 1000) + 8 * 3600) * 1000).toISOString().slice(0, 10);
    const skipLogged = new Map();
    const tlog = (message, result, meta = {}) => {
        log('活动', message, { module: 'activity', event: '宠物旅行自动', result, ...meta });
    };
    const skip = (key, message, meta = {}) => {
        const day = todayKey();
        if (skipLogged.get(key) === day) return;
        skipLogged.set(key, day);
        tlog(message, 'skip', { action: key, ...meta });
    };
    const summary = { letters: 0, settle: 0, pass: 0, bought: 0, trip: 0, guard: 0, invited: 0, companion: 0, cards: 0, bookProgress: 0, collections: 0, collectionScore: 0, errors: 0 };
    const run = async (title, action, fn) => {
        try {
            return await fn();
        } catch (error) {
            summary.errors++;
            tlog(`${title}失败: ${(error && error.message) || error}`, 'error', { action });
            return null;
        }
    };

    for (const warning of checkCompanionConfig(automation)) {
        const dedupeKey = `${todayKey()}:${warning}`;
        if (configWarnLogged.has(dedupeKey)) continue;
        configWarnLogged.add(dedupeKey);
        tlog(warning, 'error', { action: 'companion-config-check' });
    }

    if (!isTravelAutomationEnabled(automation)) {
        skip('disabled', '宠物旅行自动化开关未开启，跳过本轮');
        return { ...summary, skipped: true, reason: 'disabled' };
    }
    if (!isActivityActive(typeof getServerTimeSec === 'function' ? getServerTimeSec() : undefined)) {
        skip('expired', '川蜀纪行活动已结束，跳过本轮');
        return { ...summary, skipped: true, reason: 'expired' };
    }

    let state;
    try {
        state = await getTravelActivity();
    } catch (error) {
        tlog(`旅行状态读取失败: ${(error && error.message) || error}`, 'error', { action: 'read-state' });
        return { skipped: true, reason: 'read-failed', ...summary, errors: 1 };
    }
    const refresh = async () => {
        state = await getTravelActivity();
        return state;
    };

    // 0) 领出行初始道具：服务端幂等，「已领取」也是终态，进程内成功/已领一次后不再重发。
    if (typeof deps.claimTravelInitialItem === 'function'
        && !(deps.initialClaimState && deps.initialClaimState.done)) {
        const result = await run('领取初始道具', 'claim-initial', () => deps.claimTravelInitialItem());
        if (result) {
            if (deps.initialClaimState) deps.initialClaimState.done = true;
            if (result.alreadyClaimed === true) {
                skip('initial-already-claimed', '出行初始道具服务端已领取，跳过');
            } else {
                tlog('已领取出行初始道具（见面礼）', 'success', { action: 'claim-initial' });
                await pause(STEP_SPACER_MS);
            }
        }
    }

    // 1) 领宠物寄回的信：ClaimLetter 请求固定 {letter_state:1}，一封一领，领完重读。
    if (automation.travel_auto_claim_letter === true) {
        for (let i = 0; i < MAX_LETTER_CLAIMS_PER_TICK; i++) {
            const pending = ((state && state.letters) || []).filter((letter) => number(letter && letter.state) === 1);
            if (!pending.length) {
                if (i === 0) skip('no-letter', '当前没有待领取的宠物来信');
                break;
            }
            const result = await run('领取信件奖励', 'claim-letter', () => claimTravelLetter());
            if (!result) break;
            const rewards = ((result.rewards || []).map((item) => `${item.id}×${item.count}`).join('、'));
            summary.letters++;
            tlog(`已领取宠物来信${rewards ? `，获得 ${rewards}` : ''}`, 'success', { action: 'claim-letter' });
            await pause(STEP_SPACER_MS);
            try { await refresh(); } catch (error) {
                summary.errors++;
                tlog(`领信后刷新状态失败: ${(error && error.message) || error}，本轮剩余领取留到下一轮`, 'error', { action: 'refresh' });
                return { skipped: true, reason: 'refresh-failed', ...summary };
            }
        }
    }

    // 2) 领游历结算：服务层按结算单算出 settlePending（没旅行+有城市+没真领过）。
    //    旅行中 settle 可能是上一趟残留，服务层已判不待领，这里再挡一层。
    if (automation.travel_auto_claim_settle === true) {
        if (isTraveling(state)) {
            skip('settle-traveling', '旅行中不领结算（结算单可能是上一趟残留）');
        } else if ((state && state.settlePending) === true || (state && state.trip && state.trip.settlePending) === true) {
            let result = null;
            try {
                result = await claimTravelSettle();
            } catch (error) {
                const message = String((error && error.message) || error);
                if (/1049013|没有可领取|无可领取|没有.*结算/.test(message)) {
                    // 状态里 settlePending 是旧标记，服务端明确说没结算：
                    // 清掉本地标记并刷新，刷新后仍标待领也以服务端领取结果为准，不卡死出发。
                    tlog('服务端确认没有可领取的结算，清除旧的待结算标记', 'skip', { action: 'claim-settle-none' });
                    if (state) {
                        state.settlePending = false;
                        if (state.trip) state.trip.settlePending = false;
                    }
                    try {
                        await refresh();
                        if (state) {
                            state.settlePending = false;
                            if (state.trip) state.trip.settlePending = false;
                        }
                    } catch { /* 刷新失败也继续本轮，标记已清 */ }
                } else {
                    summary.errors++;
                    tlog(`领取游历结算失败: ${message}`, 'error', { action: 'claim-settle' });
                }
            }
            if (result) {
                summary.settle++;
                tlog('已领取游历结算（基础 / 随机 / 事件 / 剩余道具奖励）', 'success', { action: 'claim-settle' });
                await pause(STEP_SPACER_MS);
                try { await refresh(); } catch (error) {
                    summary.errors++;
                    tlog(`结算后刷新状态失败: ${(error && error.message) || error}，本轮不再出发`, 'error', { action: 'refresh' });
                    return { skipped: true, reason: 'refresh-failed', ...summary };
                }
            }
        } else {
            skip('no-settle', '当前没有待领取的游历结算');
        }
    }

    // 3) 领川蜀纪行战令：一次 Operate 76 领掉所有可领档位。
    if (automation.travel_auto_claim_pass === true) {
        const pass = await run('读取川蜀纪行战令', 'read-pass', () => getTravelPass());
        if (pass && pass.claimable && pass.claimable.length) {
            const result = await run('领取川蜀纪行战令', 'claim-pass', () => claimTravelPass());
            if (result) {
                summary.pass++;
                const count = ((result.claimed || []).length || (result.rewards || []).length);
                tlog(`已领取川蜀纪行奖励（${count} 份）`, 'success', { action: 'claim-pass' });
                await pause(STEP_SPACER_MS);
            }
        } else if (pass) {
            skip('no-pass', '川蜀纪行当前没有可领取的战令档位');
        }
    }


    // 3.5) 明信片社交：9 号互送补齐，同游白名单不变。
    // 小号白名单只有大号、大号白名单是全部小号，单看自己配置互送不了；
    // 每号把自己配置里的 uid 登记进共享文件，卡片对方范围取全登记并集
    // （大号登记 8 小号 + 小号登记大号 = 9 号互通）。并集含自己也无妨：
    // 赠卡候选排除持卡人（自己有重复卡必在持卡名单）、索要候选只找
    // 缺卡的持卡人（自己没这张不在名单），都不会选到自己。
    if (typeof deps.getTravelCardInbox === 'function') {
        const whitelist = parseUidList(automation.travel_companion_whitelist);
        const targets = parseUidList(automation.travel_companion_target_uid);
        let registered = [];
        if (deps.cardPeers && typeof deps.cardPeers.register === 'function') {
            try { registered = deps.cardPeers.register(deps.accountId || '', [...whitelist, ...targets]) || []; } catch { registered = []; }
        }
        // 赠送优先级（用户定）：优先送大号，大号有了顺延其他小号。
        // 小号 target 就是大号排最前；大号 target 是全部小号，顺序不变。
        const peers = [...new Set([...targets, ...whitelist, ...registered.map(String)])];
        if (peers.length) {
            const items = ((state && state.cards) || []);
            const countOf = new Map(items.map((c) => [String(c.id), number(c.count)]));
            const inbox = await run('读取明信片收件箱', 'card-inbox', () => deps.getTravelCardInbox());
            for (const msg of inbox || []) {
                if (number(msg.kind) === 1 && typeof deps.claimTravelCardGift === 'function') {
                    const r = await run('收取赠卡', 'card-claim', () => deps.claimTravelCardGift(msg.message));
                    if (r) { summary.cards++; tlog(`已收取 ${msg.nickname || msg.uid} 赠的明信片 ${msg.cardId}（重复卡折碎片）`, 'success', { action: 'card-claim' }); await pause(STEP_SPACER_MS); }
                } else if (number(msg.kind) === 2 && peers.includes(String(msg.uid)) && (countOf.get(String(msg.cardId)) || 0) > 1
                    && typeof deps.agreeTravelCardRequest === 'function') {
                    const r = await run('同意求卡', 'card-agree', () => deps.agreeTravelCardRequest(msg.message));
                    if (r) { summary.cards++; countOf.set(String(msg.cardId), countOf.get(String(msg.cardId)) - 1); tlog(`已同意 ${msg.nickname || msg.uid} 求卡，赠出重复明信片 ${msg.cardId}`, 'success', { action: 'card-agree' }); await pause(STEP_SPACER_MS); }
                }
            }
            const quota = typeof deps.getTravelCardQuota === 'function'
                ? await run('读取明信片额度', 'card-quota', () => deps.getTravelCardQuota()) : null;
            let giveLeft = quota ? number(quota.giveLeft) : 0;
            let askLeft = quota ? number(quota.askLeft) : 0;
            // 赠重复卡：查好友持有，只送给白名单里没这张且可交易的人。
            if (giveLeft > 0 && typeof deps.giftTravelCard === 'function' && typeof deps.getTravelCardHolders === 'function') {
                for (const card of items.filter((c) => (countOf.get(String(c.id)) || 0) > 1)) {
                    if (giveLeft <= 0) break;
                    const holders = await run('查好友持卡', 'card-holders', () => deps.getTravelCardHolders(card.id));
                    const rows = (holders && holders.holders) || [];
                    // 持卡接口只回有卡的人（count 恒 1），不在名单里才可能缺卡；逐个试，服务端拒绝换下一个。
                    const candidates = peers.filter((uid) => !rows.some((r) => String(r.uid) === uid));
                    for (const peer of candidates) {
                        if (giveLeft <= 0) break;
                        const r = await deps.giftTravelCard(peer, card.id).catch(() => null);
                        if (r) { summary.cards++; giveLeft--; countOf.set(String(card.id), countOf.get(String(card.id)) - 1); tlog(`已赠重复明信片「${card.name || card.id}」给 ${peer}`, 'success', { action: 'card-gift' }); await pause(STEP_SPACER_MS); break; }
                    }
                }
            }
            // 索要缺卡：额度有限，找到第一个白名单持有者就索要。每轮最多试 12 次防刷接口。
            let askTries = 0;
            if (askLeft > 0 && typeof deps.requestTravelCard === 'function' && typeof deps.getTravelCardHolders === 'function') {
                for (const card of items.filter((c) => !c.owned)) {
                    const holders = await run('查好友持卡', 'card-holders', () => deps.getTravelCardHolders(card.id));
                    const rows = (holders && holders.holders) || [];
                    // count 恒 1 看不出谁有重复卡，逐个向持有者索要，服务端拒绝换下一个。
                    const candidates = peers.filter((uid) => rows.some((r) => String(r.uid) === uid));
                    let asked = false;
                    for (const peer of candidates) {
                        if (++askTries > 12) break;
                        const r = await deps.requestTravelCard(peer, card.id).catch(() => null);
                        if (r) { summary.cards++; tlog(`已向 ${peer} 索要缺卡「${card.name || card.id}」`, 'success', { action: 'card-request' }); asked = true; break; }
                    }
                    if (asked) break;
                }
            }
        }
    }

    // 3.6) 图鉴进度自动领取 + 文创藏品自动激活（默认开，显式关才关；30 分钟节流）。
    // 藏品只激活 0→1 星不升星。宿主白名单未注册新键时配置里没有这两键，
    // 按默认开处理；用户在面板关掉后显式 false 生效。
    const wantBookClaim = automation.travel_auto_claim_book_progress !== false
        && typeof deps.getBookProgress === 'function' && typeof deps.claimBookProgressReward === 'function';
    const wantCollectionActivate = automation.travel_auto_activate_collection !== false
        && typeof deps.getCollectionActivationCandidates === 'function' && typeof deps.activateCollection === 'function';
    const wantScoreReward = automation.travel_auto_claim_collection_score !== false
        && typeof deps.getCollectionScoreRewardCandidates === 'function' && typeof deps.claimCollectionScoreReward === 'function';
    if (wantBookClaim || wantCollectionActivate || wantScoreReward) {
        const collectState = deps.collectCheckState || (deps.collectCheckState = { lastAt: 0 });
        const nowMs = Date.now();
        if (nowMs - number(collectState.lastAt) < COLLECT_CHECK_INTERVAL_MS) {
            skip('collect-throttled', '图鉴进度/藏品激活/评分奖励距上次检查不足 30 分钟，跳过本轮');
        } else {
            collectState.lastAt = nowMs;
            if (wantBookClaim) {
                const progress = await run('读取图鉴进度', 'read-book-progress', () => deps.getBookProgress());
                const claimable = ((progress && progress.claimable) || []).slice(0, MAX_BOOK_PROGRESS_CLAIMS_PER_TICK);
                if (progress && !claimable.length) {
                    skip('no-book-progress', `图鉴进度已收集 ${number(progress.owned)} 种，暂无达标未领的档位`);
                }
                if (claimable.length) {
                    // 固定请求逐档发，服务层一次循环领到最高达标档。
                    const target = claimable[claimable.length - 1];
                    const result = await run(`领取图鉴进度档位 ${target}`, 'claim-book-progress', () => deps.claimBookProgressReward(target));
                    if (result) {
                        const gained = Array.isArray(result.newlyClaimed) && result.newlyClaimed.length
                            ? result.newlyClaimed.length : (result.alreadyClaimed ? 0 : 1);
                        summary.bookProgress += gained;
                        const rewardText = (result.items || []).map((item) => `${item.name || item.id}×${item.count}`).join('、');
                        tlog(`已领取图鉴进度档位 ${target}${rewardText ? `（${rewardText}）` : ''}${result.alreadyClaimed ? '（服务端已领）' : ''}`, 'success', { action: 'claim-book-progress', target });
                    }
                }
            }
            if (wantCollectionActivate) {
                const candidates = await run('读取文创藏品激活候选', 'read-collection-candidates', () => deps.getCollectionActivationCandidates());
                const list = (candidates || []).slice(0, MAX_COLLECTION_ACTIVATIONS_PER_TICK);
                if (candidates && !list.length) skip('no-collection-activate', '文创藏品暂无收集到且未激活的');
                for (const item of list) {
                    const result = await run(`激活文创藏品「${item.name || item.id}」`, 'activate-collection', () => deps.activateCollection(item.id));
                    if (!result) continue;
                    if (!result.skipped) {
                        summary.collections++;
                        tlog(`已激活文创藏品「${item.name || item.id}」`, 'success', { action: 'activate-collection', collectionId: String(item.id) });
                    }
                    await pause(STEP_SPACER_MS);
                }
            }

            if (wantScoreReward) {
                // 放在藏品激活之后：激活提升总评分，这里读到的是最新评分。
                const candidates = await run('读取藏品评分奖励候选', 'read-score-reward', () => deps.getCollectionScoreRewardCandidates());
                const list = candidates || [];
                if (candidates && !list.length) {
                    skip('no-score-reward', '藏品评分奖励暂无达标未领的档位');
                } else if (list.length) {
                    const scores = list.map((row) => number(row.score)).join('/');
                    const result = await run('领取藏品评分奖励', 'claim-score-reward', () => deps.claimCollectionScoreReward());
                    if (result && result.skipped) {
                        skip('score-reward-skipped', '藏品评分奖励领取时服务端已无可领档位');
                    } else if (result) {
                        summary.collectionScore++;
                        const rewardText = (result.rewards || []).map((item) => `${item.name || item.id}×${item.count}`).join('、');
                        tlog(`已领取藏品评分奖励（达标档位 ${scores} 分）${rewardText ? `：${rewardText}` : ''}`, 'success', { action: 'claim-score-reward', scores });
                        await pause(STEP_SPACER_MS);
                    }
                }
            }
        }
    }

    // 4) 出游：同游角色优先（邀请方派比熊+邀大号 / 蹭车方接车），
    //    无角色时走原单人自动出发。
    const role = companionRole(automation);
    const ctx = {
        summary, tlog, skip, run, pause,
        refresh: async () => { state = await refresh(); return state; },
        getState: () => state,
        serverTimeSec: () => (typeof getServerTimeSec === 'function' ? getServerTimeSec() : Math.floor(Date.now() / 1000)),
    };
    if (role === 'inviter') {
        await runInviter(automation, deps, state, ctx);
        state = ctx.getState();
    } else if (role === 'both') {
        await runBoth(automation, deps, state, ctx);
        state = ctx.getState();
    } else if (role === 'rider') {
        await runRider(automation, deps, state, ctx);
        state = ctx.getState();
    } else if (automation.travel_auto_start_trip === true) {
        const traveling = isTraveling(state);
        if (traveling) {
            const left = number(state && state.trip && state.trip.remainingSec);
            skip('traveling', `已有宠物犬在旅行中${left > 0 ? `（剩余 ${Math.ceil(left / 60)} 分钟）` : ''}，跳过本次出发`);
        } else if ((state && state.settlePending) === true || (state && state.trip && state.trip.settlePending) === true) {
            skip('settle-pending', '游历结算待领取，先结算再出发');
        } else if (state) {
            // 出发前不再单独 refresh：本轮开头已读过状态，中间只读检查不改变旅行状态，
            // 写操作（领信/结算）后各自刷新过；多一次全量读只会撞网关限流。
            await startTrip(automation, deps, state, ctx);
        }
    }

    tlog(`宠物旅行自动化本轮结束：领信 ${summary.letters}、结算 ${summary.settle}、战令 ${summary.pass}、购买 ${summary.bought}、出发 ${summary.trip}、换岗 ${summary.guard}、邀请 ${summary.invited}、蹭车 ${summary.companion}、明信片 ${summary.cards}、图鉴档位 ${summary.bookProgress}、藏品激活 ${summary.collections}、评分奖励 ${summary.collectionScore}、异常 ${summary.errors}`,
        summary.errors ? 'error' : 'ok', summary);
    return { skipped: false, ...summary };
}

// 出发这一步：按加点降序找狗 → 选高等级食物（缺货则按货币开关买）→ 选有库存的玩具 → PlaceItem → 换另一只狗看护。
async function startTrip(automation, deps, initialState, ctx) {
    const { summary, tlog, skip, run, pause, refresh, getState } = ctx;
    let state = initialState;
    let didWithdraw = false;

    // 大号规则（用户定）：比熊不旅行。出发狗配护主犬、或接车优先表
    // 没写比熊时，单人出发也不选比熊（配置被冲掉走单人模式时同样守）。
    const prefNames = parseDogPref(automation.travel_companion_dog_pref);
    const excludeBichon = automation.travel_companion_depart_dog === 'guard'
        || (prefNames.length > 0 && !prefNames.includes(BICHON_NAME));
    const rank = (dogs) => rankTravelDogs(dogs)
        .filter((dog) => !(excludeBichon && dog.name === BICHON_NAME));

    // 最高加点的狗正在守护时先收回（要的是让高加点狗去旅行，而不是让它一直看家）。
    let ranked = rank(state && state.dogs);
    const top = ranked[0];
    if (automation.travel_auto_guard_swap === true && top && top.guarding === true && canTravel({ ...top, guarding: false })) {
        const result = await run('收回守护中的高加点宠物犬', 'withdraw-guard', () => deps.withdrawTravelDog());
        if (!result) return;
        didWithdraw = true;
        tlog(`已收回守护中的「${top.name || top.id}」，重新按旅行加点选狗`, 'success', { action: 'withdraw-guard', dogId: top.id });
        await pause(STEP_SPACER_MS);
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`收回后刷新状态失败: ${(error && error.message) || error}，本轮不出发`, 'error', { action: 'refresh' });
            return;
        }
        ranked = rank(state && state.dogs);
    }

    const dog = ranked.find((row) => canTravel(row));
    if (!dog && didWithdraw && top) {
        const restored = await run('恢复守护位', 'deploy-guard', () => deps.deployTravelDog(top.id));
        if (restored) { summary.guard++; tlog(`收回后无狗可出游，已恢复「${top.name || top.id}」守护位`, 'success', { action: 'deploy-guard', dogId: top.id }); }
    }
    if (!dog) {
        const resting = rank(state && state.dogs).filter((row) => row && isResting(row));
        skip('no-dog', resting.length
            ? `没有可出游的宠物犬（${resting.map((row) => `${row.name || row.id} 休息剩余 ${Math.ceil(number(row.restRemainingSec) / 60)} 分钟`).join('、')}）`
            : '没有可出游的宠物犬（都在旅行、守护或未解锁）');
        return;
    }

    // 食物：已解锁的高等级优先；选中那份库存为 0 时按允许货币买 1 份，买完重读确认。
    let food = pickTravelFood(state, automation);
    if (!food) {
        skip('no-food', '没有已解锁且可购买（货币开关允许）的行囊食物，跳过出发');
        return;
    }
    if (number(food.owned) <= 0) {
        if (automation.travel_auto_buy_food !== true || !food.shop || !(food.shop.goodsId || food.shop.goods_id)) {
            skip('no-food', '高等级食物库存为 0 且不允许自动购买，跳过出发');
            return;
        }
        const bought = await run(`购买「${food.name || food.id}」`, 'buy-food', () => deps.buyTravelFood((food.shop.goodsId || food.shop.goods_id), 1));
        if (!bought) return;
        summary.bought++;
        tlog(`已购买「${food.name || food.id}」×1（${food.currency || (food.shop && food.shop.currency_id) || ''} ${number(food.price)}）`, 'success', { action: 'buy-food', goodsId: (food.shop.goodsId || food.shop.goods_id) });
        await pause(STEP_SPACER_MS);
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`购买后刷新状态失败: ${(error && error.message) || error}，本轮不出发`, 'error', { action: 'refresh' });
            return;
        }
        const fresh = ((state && state.foods) || []).find((row) => String(row.id) === String(food.id));
        if (!fresh || number(fresh.owned) <= 0) {
            summary.errors++;
            tlog(`购买后「${food.name || food.id}」库存仍为 0，本轮不出发`, 'error', { action: 'buy-food' });
            return;
        }
        food = fresh;
        ranked = rank(state && state.dogs);
        if (!ranked.some((row) => String(row.id) === String(dog.id) && canTravel(row))) {
            skip('dog-state-changed', '购买后宠物犬状态变化，本轮不出发，下一轮重新选狗');
            return;
        }
    }

    const toy = pickTravelToy(state);
    const trip = await run('自动出发', 'place-item', () => placeWithSettleFallback(automation, deps, ctx, {
        foodId: food.id,
        // 玩具没库存就不带：服务层会把空 toyId 变成省略的 toy 子消息。
        toyId: toy ? toy.id : '',
        dogId: dog.id,
        foodCount: 1,
        toyCount: 1,
    }));
    if (!trip) return;
    summary.trip++;
    tlog(`已出发：「${dog.name || dog.id}」带「${food.name || food.id}」×1${toy ? ` + 「${toy.name || toy.id}」×1` : '（无玩具库存，不带玩具）'}`, 'success', {
        action: 'place-item', dogId: dog.id, foodId: food.id, toyId: toy ? toy.id : '',
    });

    // 收回过守护狗就要补一个看护位：从剩下的空闲狗里按加点降序挑「另一条狗」。
    if (!didWithdraw || automation.travel_auto_guard_swap !== true) return;
    await pause(STEP_SPACER_MS);
    try { state = await refresh(); } catch (error) {
        summary.errors++;
        tlog(`出发后刷新状态失败: ${(error && error.message) || error}，本轮不换岗`, 'error', { action: 'refresh' });
        return;
    }
    const guard = rankTravelDogs((getState() && getState().dogs) || (state && state.dogs))
        .find((row) => canGuard(row, dog.id));
    if (!guard) {
        skip('no-guard', '出发后没有另一条空闲宠物犬可看守');
        return;
    }
    const deployed = await run('启用另一条宠物犬看护', 'deploy-guard', () => deps.deployTravelDog(guard.id));
    if (!deployed) return;
    summary.guard++;
    tlog(`已让「${guard.name || guard.id}」接替看护`, 'success', { action: 'deploy-guard', dogId: guard.id });
}

function isSettlePending(state) {
    return (state && state.settlePending) === true
        || (state && state.trip && state.trip.settlePending) === true;
}

/**
 * 出发兜底：settlePending 判 false 但服务端其实有未领结算时，派狗会报
 * 1049003「当前不能调整行囊」（2026-12-12 失忆1 实证，手动领结算后才出发）。
 * 只在这个明确报错、且自动领结算开关开着时领一次结算再重试出发一次；
 * 领不到或开关关着就把原报错抛回去，不多发写请求。
 */
async function placeWithSettleFallback(automation, deps, ctx, input) {
    try {
        return await deps.placeTravelItem(input);
    } catch (error) {
        const message = String((error && error.message) || error);
        if (!/1049003|不能调整行囊/.test(message)
            || automation.travel_auto_claim_settle !== true
            || typeof deps.claimTravelSettle !== 'function') {
            throw error;
        }
        ctx.tlog('出发被未领结算卡住（行囊不可调整），兜底领取结算后重试出发', 'skip', { action: 'claim-settle-fallback' });
        try {
            await deps.claimTravelSettle();
        } catch {
            throw error;
        }
        ctx.summary.settle++;
        await ctx.pause(STEP_SPACER_MS);
        return deps.placeTravelItem(input);
    }
}

/** 选食物，缺货时按货币开关买 1 份并重读确认。成功返回 {food, state}，失败返回 null。 */
async function acquireFood(automation, deps, state, ctx, pickFood) {
    const { summary, tlog, skip, run, pause, refresh } = ctx;
    let food = pickFood(state, automation);
    if (!food) {
        skip('no-food', '没有已解锁且可购买（货币开关允许）的行囊食物，跳过出发');
        return null;
    }
    if (number(food.owned) > 0) return { food, state };
    if (automation.travel_auto_buy_food !== true || !food.shop || !(food.shop.goodsId || food.shop.goods_id)) {
        skip('no-food', '食物库存为 0 且不允许自动购买，跳过出发');
        return null;
    }
    const bought = await run(`购买「${food.name || food.id}」`, 'buy-food', () => deps.buyTravelFood((food.shop.goodsId || food.shop.goods_id), 1));
    if (!bought) return null;
    summary.bought++;
    tlog(`已购买「${food.name || food.id}」×1（${food.currency || (food.shop && food.shop.currency_id) || ''} ${number(food.price)}）`, 'success', { action: 'buy-food', goodsId: (food.shop.goodsId || food.shop.goods_id) });
    await pause(STEP_SPACER_MS);
    let freshState;
    try { freshState = await refresh(); } catch (error) {
        summary.errors++;
        tlog(`购买后刷新状态失败: ${(error && error.message) || error}，本轮不出发`, 'error', { action: 'refresh' });
        return null;
    }
    const fresh = ((freshState && freshState.foods) || []).find((row) => String(row.id) === String(food.id));
    if (!fresh || number(fresh.owned) <= 0) {
        summary.errors++;
        tlog(`购买后「${food.name || food.id}」库存仍为 0，本轮不出发`, 'error', { action: 'buy-food' });
        return null;
    }
    return { food: fresh, state: freshState };
}

/** 出发后看护位空着就补一只：小号没有护主犬，比熊出发后看护位可能一直空着。 */
async function ensureGuardAfterDepart(deps, state, ctx, tripDogId) {
    if (!state) return;
    const guardId = String(state.guardDogId || '');
    if (guardId && guardId !== '0') return;
    await deployReplacementGuard(deps, state, ctx, tripDogId);
}

/**
 * 任意出发小号的看护位（2026-12-27 用户定：比熊在家就让他看护）：
 * 比熊在家歇够且不在看护位就部署比熊（顶掉别的狗）；比熊休息中且
 * 看护位空着，先补一只空闲狗，比熊歇够后下一轮再换回来。
 */
async function ensureAnyGuardHome(automation, deps, state, ctx) {
    if (!state || !isAnyDepartDog(automation)) return;
    if (typeof deps.deployTravelDog !== 'function') return;
    const { summary, tlog, run } = ctx;
    const bichon = findDogByName(state, BICHON_NAME);
    const guardId = String(state.guardDogId || '');
    if (bichon && guardId === String(bichon.id)) return;
    if (bichon && canGuard(bichon, null)) {
        const deployed = await run('启用比熊看护', 'deploy-guard', () => deps.deployTravelDog(bichon.id));
        if (deployed) {
            summary.guard++;
            tlog('比熊在家，已启用比熊看护', 'success', { action: 'deploy-guard', dogId: bichon.id });
        }
        return;
    }
    if (!guardId || guardId === '0') await deployReplacementGuard(deps, state, ctx, null);
}

/** 收回守护狗出发后补看护位：比熊在家优先比熊看护，其余按加点降序。 */
async function deployReplacementGuard(deps, state, ctx, tripDogId) {
    const { summary, tlog, skip, run } = ctx;
    const ranked = rankTravelDogs(state && state.dogs);
    const guard = ranked.find((row) => row.name === BICHON_NAME && canGuard(row, tripDogId))
        || ranked.find((row) => canGuard(row, tripDogId));
    if (!guard) {
        skip('no-guard', '没有另一条空闲宠物犬可看守');
        return;
    }
    const deployed = await run('启用另一条宠物犬看护', 'deploy-guard', () => deps.deployTravelDog(guard.id));
    if (!deployed) return;
    summary.guard++;
    tlog(`已让「${guard.name || guard.id}」接替看护`, 'success', { action: 'deploy-guard', dogId: guard.id });
}

/**
 * 邀请方：出发狗歇够就出发（小号派比熊、大号派护主犬），出发后邀请
 * 目标列表里的所有人同游；已在路上时窗口未关就给还没上车的补发。
 * 护主犬 20 点后不出发。返回本轮是否已出发（both 角色排优先级用）。
 */
async function runInviter(automation, deps, initialState, ctx) {
    const { summary, tlog, skip, run, pause, refresh } = ctx;
    let state = initialState;
    const targets = parseUidList(automation.travel_companion_target_uid);
    const departDogName = resolveDepartDogName(automation.travel_companion_depart_dog);
    const anyDog = isAnyDepartDog(automation);
    const hour = beijingHour(ctx.serverTimeSec());
    // 任意出发：歇够的非比熊/非护主犬按加点降序派，比熊留在家看护。
    const pickAnyDepartDog = (currentState) => rankTravelDogs(currentState && currentState.dogs)
        .filter((dog) => dog.name !== BICHON_NAME && dog.name !== GUARD_DOG_NAME)
        .find((dog) => canTravel(dog) || (dog.guarding === true && canTravel({ ...dog, guarding: false }))) || null;
    const pickDepartDog = (currentState) => (anyDog
        ? pickAnyDepartDog(currentState)
        : findDogByName(currentState, departDogName));

    const inviteTargets = async (currentState) => {
        if (!targets.length) {
            skip('companion-no-target', '同游邀请方未配置目标 uid，无法邀请');
            return;
        }
        if (typeof deps.sendTravelInvite !== 'function') {
            skip('companion-no-invite-api', '宿主未提供发邀请能力，无法邀请');
            return;
        }
        const aboard = new Set(((currentState && currentState.companions) || []).map((row) => String(row.uid)));
        const sentRows = new Map(((currentState && currentState.invites && currentState.invites.sent) || [])
            .map((row) => [String(row.uid), row]));
        for (const targetUid of targets) {
            if (aboard.has(targetUid)) continue;
            const sentRow = sentRows.get(targetUid);
            // 邀请 30 分钟过期，出发时发的撑不到剩 2:45 上车点；
            // 剩余 3:05~2:45 窗口内补发一张新的（pending 也补）。
            const beginSec = number(currentState && currentState.trip && currentState.trip.beginTime);
            const elapsedSec = beginSec > 0 ? ctx.serverTimeSec() - beginSec : 0;
            const resendWindow = elapsedSec >= 35 * 60 && elapsedSec < BOARD_AFTER_DEPART_SEC;
            if (sentRow && number(sentRow.state) === 6) continue;
            if (sentRow && sentRow.pending === true && !resendWindow) continue;
            const sent = await run('邀请同游', 'send-invite', () => deps.sendTravelInvite(targetUid));
            if (!sent) continue;
            summary.invited++;
            tlog(`已邀请 uid ${targetUid} 同游，邀请 ${number(sent.expireMinutes) || 30} 分钟内有效`, 'success', { action: 'send-invite', uid: targetUid });
            await pause(STEP_SPACER_MS);
        }
    };

    if (isTraveling(state)) {
        await ensureAnyGuardHome(automation, deps, state, ctx);
        const beginSec = number(state && state.trip && state.trip.beginTime);
        const elapsedSec = beginSec > 0 ? ctx.serverTimeSec() - beginSec : 0;
        if (beginSec > 0 && elapsedSec < 35 * 60 && typeof deps.scheduleTravelTick === 'function') {
            deps.scheduleTravelTick((35 * 60 - elapsedSec) * 1000, 'invite-resend');
        }
        const deadline = number(state && state.inviteDeadline);
        const aboard = new Set(((state && state.companions) || []).map((row) => String(row.uid)));
        const pending = targets.filter((uid) => !aboard.has(uid));
        if (pending.length && deadline > 0 && ctx.serverTimeSec() <= deadline) {
            await inviteTargets(state);
        } else {
            const left = number(state && state.trip && state.trip.remainingSec);
            skip('traveling', `${departDogName}旅行中${left > 0 ? `（剩余 ${Math.ceil(left / 60)} 分钟）` : ''}${pending.length ? '' : '，目标已全部同行'}`);
        }
        return true;
    }
    if (automation.travel_auto_start_trip !== true) {
        skip('start-trip-off', '自动出发开关未开启，邀请方不出发');
        return false;
    }
    if (isSettlePending(state)) {
        skip('settle-pending', '游历结算待领取，先结算再出发');
        return false;
    }
    // 出发前不再单独 refresh（同单人分支）：本轮状态已是最新写后快照。
    if (isTraveling(state)) {
        skip('traveling', '已有宠物犬在旅行中，跳过本次出发');
        return true;
    }

    // 排班 hold（2026-12-14 用户定）：比熊发车号没到发车点
    // （上一环结束前 55 分钟）一律不出发，等待多久都 hold；
    // 没抢到留车名额也不放行单人跑，到发车点仍没名额就顺延等下一轮
    // 排班。比熊现在歇够、或到发车点能歇够的，才占名额；发车点前
    // 歇不够的释放名额让其他小号补位（1.2.36 规则），自己也不出发
    // （狗没歇够，下面的出发判断自然会跳过）。
    // 配对同行号（travel_companion_seamless=false）不参与大号排班留车：
    // 自由两两配对发车不受大号结束时间 hold，也不抢属于/属于2的名额。
    if (departDogName === BICHON_NAME && automation.travel_companion_seamless !== false
        && deps.seamless && typeof deps.seamless.read === 'function') {
        try {
            const dog = findDogByName(state, BICHON_NAME);
            const rider = deps.seamless.read();
            const nowSec = ctx.serverTimeSec();
            const departAt = seamlessDepartAt(rider, nowSec);
            if (dog && departAt > 0) {
                const waitSec = departAt - nowSec;
                const restSec = number(dog.restRemainingSec);
                const readyByDepart = canTravel({ ...dog, guarding: false })
                    || (restSec > 0 && restSec <= waitSec);
                if (!readyByDepart) {
                    if (typeof deps.seamless.release === 'function') deps.seamless.release(number(rider.riderEnd), String(deps.accountId || ''));
                } else {
                    const mine = deps.seamless.claim(number(rider.riderEnd), String(deps.accountId || ''));
                    if (waitSec > 0) {
                        if (mine && waitSec <= SEAMLESS_SCHEDULE_WINDOW_SEC
                            && typeof deps.scheduleTravelTick === 'function') {
                            deps.scheduleTravelTick(waitSec * 1000, 'seamless-depart');
                        }
                        skip('seamless-hold', `排班 hold：等上一环结束前 55 分钟发车（约 ${Math.ceil(waitSec / 60)} 分钟后，比熊${restSec > 0 ? `休息剩 ${Math.ceil(restSec / 60)} 分钟` : '已歇够'}${mine ? '，已占留车名额' : '，未占到名额也不单人出发'}）`);
                        return false;
                    }
                    if (!mine) {
                        skip('seamless-no-slot', '排班 hold：已到发车点但没抢到留车名额，顺延等下一轮排班，不单人出发');
                        return false;
                    }
                    // 已到发车点且名额是自己的：放行出发，下一环能在
                    // 1 小时邀请窗口内空出来（发车后 55 分钟正好结束）。
                }
            }
        } catch { /* 排班文件异常不卡出发 */ }
    }
    // 比熊先上看护位，再派其它歇够的狗出发（任意出发口径）。
    await ensureAnyGuardHome(automation, deps, state, ctx);
    let departDog = pickDepartDog(state);
    if (!departDog) {
        skip('no-depart-dog', anyDog
            ? '没有歇够的非比熊宠物犬可出发（比熊留在家看护）'
            : `没有已解锁的${departDogName}，邀请方无法出发`);
        return false;
    }
    let didWithdraw = false;
    if (departDog.guarding === true && canTravel({ ...departDog, guarding: false })) {
        const result = await run(`收回守护中的${departDog.name || departDogName}`, 'withdraw-guard', () => deps.withdrawTravelDog());
        if (!result) return false;
        didWithdraw = true;
        tlog(`已收回守护中的「${departDog.name || departDogName}」，准备出发邀请同游`, 'success', { action: 'withdraw-guard', dogId: departDog.id });
        await pause(STEP_SPACER_MS);
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`收回后刷新状态失败: ${(error && error.message) || error}，本轮不出发`, 'error', { action: 'refresh' });
            return false;
        }
        departDog = pickDepartDog(state);
    }
    if (!departDog || !canTravel(departDog)) {
        const rest = departDog ? number(departDog.restRemainingSec) : 0;
        skip('depart-dog-not-ready', rest > 0
            ? `${departDog.name || departDogName}休息剩余 ${Math.ceil(rest / 60)} 分钟，歇够再出发`
            : `${departDogName}当前不可出游（旅行/疲劳/守护中）`);
        if (didWithdraw && departDog) {
            const restored = await run('恢复守护位', 'deploy-guard', () => deps.deployTravelDog(departDog.id));
            if (restored) { summary.guard++; tlog(`出不了门，已恢复「${departDog.name || departDogName}」守护位`, 'success', { action: 'deploy-guard', dogId: departDog.id }); }
        }
        return false;
    }

    const acquired = await acquireFood(automation, deps, state, ctx, pickTravelFood);
    if (!acquired) {
        if (didWithdraw) await deployReplacementGuard(deps, ctx.getState(), ctx, null);
        return false;
    }
    state = acquired.state;
    const freshDepartDog = ((state && state.dogs) || []).find((row) => String(row.id) === String(departDog.id));
    if (!freshDepartDog || !canTravel(freshDepartDog)) {
        skip('dog-state-changed', `购买后${departDog.name || departDogName}状态变化，本轮不出发，下一轮重新判断`);
        if (didWithdraw) await deployReplacementGuard(deps, state, ctx, null);
        return false;
    }
    departDog = freshDepartDog;

    const toy = pickTravelToy(state);
    const trip = await run(`${departDog.name || departDogName}自动出发`, 'place-item', () => placeWithSettleFallback(automation, deps, ctx, {
        foodId: acquired.food.id,
        toyId: toy ? toy.id : '',
        dogId: departDog.id,
        foodCount: 1,
        toyCount: 1,
    }));
    if (!trip) return false;
    summary.trip++;
    tlog(`${departDog.name || departDogName}已出发：带「${acquired.food.name || acquired.food.id}」×1${toy ? ` + 「${toy.name || toy.id}」×1` : '（无玩具库存，不带玩具）'}`, 'success', {
        action: 'place-item', dogId: departDog.id, foodId: acquired.food.id, toyId: toy ? toy.id : '',
    });

    await pause(STEP_SPACER_MS);
    try { state = await refresh(); } catch (error) {
        summary.errors++;
        tlog(`出发后刷新状态失败: ${(error && error.message) || error}`, 'error', { action: 'refresh' });
        state = null;
    }
    if (state) {
        recordCarSpecies(state.inviteCode, departDog.name || departDogName);
        await ensureAnyGuardHome(automation, deps, state, ctx);
        await ensureGuardAfterDepart(deps, state, ctx, departDog.id);
    }
    await inviteTargets(state);
    return true;
}

/** 蹭车方接车：只接白名单小号的待处理邀请，带同游字段出发即完成接受。 */
async function acceptCompanionInvite(automation, deps, state, ctx, whitelist, hour) {
    const { summary, tlog, skip, run } = ctx;
    // 白名单为空 = 谁的车都接，但只接比熊/护主犬的车：邀请不带狗种，
    // 按整段时长判断，超过 3h50m 的不接。state 是车主行程状态，不按 state 过滤。
    // 配对小号（depart_dog=any）任意狗发车，接车方同样配 any 时接任意时长。
    const allowAnyCar = isAnyDepartDog(automation);
    const allReceived = (state && state.invites && state.invites.received) || [];
    const rejectReason = (row) => {
        if (!isPendingReceivedInvite(row)) return `state=${number(row.state)} 非待处理`;
        if (!row.inviteCode) return '无邀请码';
        if (whitelist.length && !whitelist.includes(String(row.uid))) return '不在白名单';
        if (!allowAnyCar && !isFastCarInvite(row)) return `整段 ${number(row.durationSec)}s 超过 3 小时 50 分`;
        if (number(row.field6) < BOARD_AFTER_DEPART_SEC) return `发车 ${number(row.field6)}s，还没到发车后 55 分钟上车点`;
        return '';
    };
    const received = sortReceivedInvites(allReceived.filter((row) => !rejectReason(row)));
    const filtered = allReceived.filter((row) => rejectReason(row));
    if (filtered.length) {
        skip('invite-filtered', '有同游邀请被过滤：'
            + filtered.map((row) => `uid=${row.uid} state=${number(row.state)} durationSec=${number(row.durationSec)}（${rejectReason(row)}）`).join('；'),
        { filtered: filtered.map((row) => ({ uid: String(row.uid), state: number(row.state), durationSec: number(row.durationSec) })) });
    }
    if (!received.length) {
        const early = allReceived.filter((row) => isPendingReceivedInvite(row) && row.inviteCode
            && (!whitelist.length || whitelist.includes(String(row.uid))) && (allowAnyCar || isFastCarInvite(row))
            && number(row.field6) < BOARD_AFTER_DEPART_SEC);
        if (early.length && typeof deps.scheduleTravelTick === 'function') {
            const delaySec = Math.min(...early.map((row) => BOARD_AFTER_DEPART_SEC - number(row.field6)));
            deps.scheduleTravelTick(delaySec * 1000, 'board');
            tlog(`已记录同游邀请，${Math.ceil(delaySec / 60)} 分钟后发车满 55 分钟自动上车`, 'skip', { action: 'board-scheduled' });
        }
        skip('no-invite', whitelist.length
            ? '当前没有白名单小号的同游邀请'
            : '当前没有比熊/护主犬的同游邀请（超过 3 小时 50 分的不接）');
        return false;
    }
    const invite = received[0];
    const dog = pickRiderDog(state, hour, {
        prefNames: parseDogPref(automation.travel_companion_dog_pref),
        onCarSpecies: carSpecies(invite.inviteCode),
    });
    if (!dog) {
        skip('no-rider-dog', '没有可接车的空闲宠物犬（比熊锁死，护主犬守护中或 20 点后排除，其余休息/旅行中）');
        return false;
    }
    // 蹭车不带乘客 food/toy（行囊是车主的，带了报 1049001，2026-12-25 抓包），
    // 也不用为乘客买食物。
    const freshDog = rankTravelDogs(state && state.dogs)
        .find((row) => String(row.id) === String(dog.id));
    if (!freshDog || !canTravel(freshDog)) {
        skip('dog-state-changed', '宠物犬状态变化，本轮不接车，下一轮重新判断');
        return false;
    }
    // 逐张试邀请：旧邀请可能已失效（服务端回「当前邀请已失效」），
    // 不能因为第一张失效就放弃后面新鲜的邀请。
    let trip = null;
    let usedInvite = invite;
    for (const candidate of received) {
        usedInvite = candidate;
        trip = await run('蹭车出发', 'companion-place', () => placeWithSettleFallback(automation, deps, ctx, {
            foodId: '',
            toyId: '',
            dogId: dog.id,
            foodCount: 1,
            toyCount: 1,
            companionUid: candidate.uid,
            companionFlag: number(candidate.state) || 1,
            inviteCode: candidate.inviteCode,
        }));
        if (trip) break;
        tlog(`邀请 uid=${candidate.uid} 上车失败，试下一张邀请`, 'skip', { action: 'invite-retry-next', uid: String(candidate.uid) });
    }
    if (!trip) return false;
    const invite2 = usedInvite;
    summary.companion++;
    summary.trip++;
    recordCarSpecies(invite2.inviteCode, dog.name);
    try {
        const freshState = await ctx.refresh();
        await ensureAnyGuardHome(automation, deps, freshState, ctx);
        await ensureGuardAfterDepart(deps, freshState, ctx, dog.id);
    } catch (error) {
        summary.errors++;
        tlog(`蹭车后刷新状态失败: ${(error && error.message) || error}，本轮不补看护位`, 'error', { action: 'refresh' });
    }
    tlog(`已蹭车：「${dog.name || dog.id}」跟 ${invite2.nickname || invite2.uid} 同游（整段约 ${Math.round(number(invite2.durationSec) / 60)} 分钟）`, 'success', {
        action: 'companion-place', dogId: dog.id, uid: String(invite2.uid),
    });
    return true;
}

/** 护主犬晚间回位：20 点后若在家且不在看护位，部署看护，保证 23:58 前刷礼盒。 */
async function ensureGuardDogHome(deps, state, ctx) {
    const { summary, tlog, skip, run } = ctx;
    const guardDog = findDogByName(state, GUARD_DOG_NAME);
    if (!guardDog) return;
    if (String((state && state.guardDogId) || '') === String(guardDog.id)) return;
    const travelingDog = ((state && state.dogs) || []).find((dog) => dog && (dog.busy === true || number(dog.state) === 2));
    if (!canGuard(guardDog, travelingDog ? travelingDog.id : null)) {
        skip('guard-dog-not-home', '护主犬不在家或休息中，暂无法回看护位（23:58 前需在位刷礼盒）');
        return;
    }
    const deployed = await run('护主犬回看护位', 'deploy-guard-dog', () => deps.deployTravelDog(guardDog.id));
    if (!deployed) return;
    summary.guard++;
    tlog('护主犬已回看护位，0 点礼盒不受影响', 'success', { action: 'deploy-guard-dog', dogId: guardDog.id });
}

/**
 * 双角色：既出发邀请、也接别人的车。
 * 大号 depart_first=true：护主犬好了先出发邀全部小号，没出发成再接小号的车。
 * 小号 depart_first=false：先排队上大号的车，没车再自己比熊出发邀大号。
 * 晚间确保护主犬回看护位（与 rider 同口径）。
 */
async function runBoth(automation, deps, initialState, ctx) {
    const { summary, tlog, skip, refresh } = ctx;
    let state = initialState;
    const whitelist = parseUidList(automation.travel_companion_whitelist);
    const hour = beijingHour(ctx.serverTimeSec());
    // both 里只有大号（depart_first）是排班的 rider，小号 both 不写。
    if (automation.travel_companion_depart_dog === 'guard') publishRiderState(deps, state, ctx);

    if (isTraveling(state)) {
        await runInviter(automation, deps, state, ctx);
        state = ctx.getState();
    } else if (isSettlePending(state)) {
        skip('settle-pending', '游历结算待领取，先结算再出发/接车');
    } else if (automation.travel_companion_depart_first === true) {
        const departed = await runInviter(automation, deps, state, ctx);
        state = ctx.getState();
        if (!departed && state && !isTraveling(state) && !isSettlePending(state)) {
            await acceptCompanionInvite(automation, deps, state, ctx, whitelist, hour);
            state = ctx.getState();
        }
    } else {
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`接车前刷新状态失败: ${(error && error.message) || error}`, 'error', { action: 'refresh' });
            state = null;
        }
        let boarded = false;
        if (state && !isTraveling(state) && !isSettlePending(state)) {
            boarded = await acceptCompanionInvite(automation, deps, state, ctx, whitelist, hour);
            state = ctx.getState();
        }
        if (!boarded && state && !isTraveling(state)) {
            await runInviter(automation, deps, state, ctx);
            state = ctx.getState();
        }
    }

    // 护主犬 20 点后不出发也不回看护位，就等下一轮轮换。
}

/**
 * 蹭车方（大号）：不单人出发，只接白名单小号邀请；比熊永不派，
 * 护主犬守护中/20 点后不派，晚间确保护主犬回看护位刷礼盒。
 */
async function runRider(automation, deps, initialState, ctx) {
    const { summary, tlog, skip, refresh } = ctx;
    let state = initialState;
    const whitelist = parseUidList(automation.travel_companion_whitelist);
    const hour = beijingHour(ctx.serverTimeSec());
    publishRiderState(deps, state, ctx);
    await ensureAnyGuardHome(automation, deps, state, ctx);

    if (isTraveling(state)) {
        const left = number(state && state.trip && state.trip.remainingSec);
        skip('traveling', `已有宠物犬在旅行中${left > 0 ? `（剩余 ${Math.ceil(left / 60)} 分钟）` : ''}，跳过接车`);
    } else if (isSettlePending(state)) {
        skip('settle-pending', '游历结算待领取，先结算再接车');
    } else {
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`接车前刷新状态失败: ${(error && error.message) || error}`, 'error', { action: 'refresh' });
            state = null;
        }
        if (state && !isTraveling(state) && !isSettlePending(state)) {
            await acceptCompanionInvite(automation, deps, state, ctx, whitelist, hour);
            state = ctx.getState();
            // 刚上车就把新结束时间写出去，不等下一轮 10 分钟。
            publishRiderState(deps, state, ctx);
        }
    }

}

// ---- worker 侧组装：把宿主的真实服务接进旅行服务 ----
// 宿主模块按相对路径 require（插件装在 core/plugins/pet-travel/ 时）；
// 找不到时返回 null，服务层会用空实现兜底、写动作报明确错误。
function safeRequire(relativePath) {
    try { return require(relativePath); } catch { return null; }
}

// 背包物品读取：宿主 warehouse.getBagItems(reply) 是「从 BagReply 提取
// items」的解析函数、不是取数函数，无参调用恒返回 []（明信片碎片 1010
// 因此一直显示 0，食物库存/卡册并集同受影响）。必须先 getBag() 拿
// 回包再解析；回包形态 item_bag.items / items 都认。没有 getBag 的
// 宿主才回退无参 getBagItems（个别宿主实现可能直接返回数组）。
function extractBagItems(bag, parse) {
    if (Array.isArray(bag)) return bag;
    if (typeof parse === 'function') {
        const items = parse(bag);
        if (Array.isArray(items) && items.length) return items;
    }
    if (bag && bag.item_bag && Array.isArray(bag.item_bag.items)) return bag.item_bag.items;
    return (bag && Array.isArray(bag.items)) ? bag.items : [];
}

function createBagItemsReader(ctx, warehouse) {
    return async () => {
        const game = (ctx && ctx.game) || {};
        const getBag = typeof game.getBag === 'function' ? () => game.getBag()
            : (warehouse && typeof warehouse.getBag === 'function' ? () => warehouse.getBag() : null);
        const parse = typeof game.getBagItems === 'function' ? game.getBagItems
            : (warehouse && typeof warehouse.getBagItems === 'function' ? warehouse.getBagItems : null);
        if (getBag) return extractBagItems(await getBag(), parse);
        if (parse) {
            const items = await parse();
            return Array.isArray(items) ? items : extractBagItems(items, null);
        }
        return [];
    };
}

function buildTravelService(ctx) {
    const network = safeRequire('../../src/utils/network');
    const utils = safeRequire('../../src/utils/utils');
    const pets = safeRequire('../../src/services/pets');
    const dogSkillGifts = safeRequire('../../src/services/dog-skill-gifts');
    const activity = safeRequire('../../src/services/activity');
    const warehouse = safeRequire('../../src/services/warehouse');

    const sendMsg = network && network.sendMsgAsync;
    const client = createTravelClient({
        sendMsg: sendMsg ? (service, method, body) => sendMsg(service, method, body) : null,
        log: (tag, msg, meta) => { if (ctx && typeof ctx.log === 'function') ctx.log(tag, msg, meta); },
    });

    const getBagItems = createBagItemsReader(ctx, warehouse);

    const getGuardDogId = async () => {
        try {
            if (!dogSkillGifts || typeof dogSkillGifts.getDogInfo !== 'function') return '';
            const info = await dogSkillGifts.getDogInfo();
            const id = info && (info.current_dog_id ?? info.currentDogId);
            return id ? String(id) : '';
        } catch { return ''; }
    };

    const runtimePaths = safeRequire('../../src/config/runtime-paths');
    const accountId = resolveAccountId(ctx);
    const claimedSettleFile = runtimePaths && typeof runtimePaths.getDataFile === 'function' && accountId
        ? runtimePaths.getDataFile(`pet-travel-claimed-settle-${accountId}.json`)
        : '';

    return createTravelService({
        client,
        claimedSettleFile,
        getBagItems,
        getGuardDogId,
        getServerTimeSec: utils && utils.getServerTimeSec ? utils.getServerTimeSec : undefined,
        listActivityGroups: activity && activity.listActivityGroups ? activity.listActivityGroups : null,
        operateActivity: activity && activity.operateActivityReply
            ? (activityId, cmd) => activity.operateActivityReply(activityId, cmd) : null,
        withdrawDog: pets && pets.withdrawDog ? pets.withdrawDog : null,
        deployDog: pets && pets.deployDog ? pets.deployDog : null,
        log: (tag, msg, meta) => { if (ctx && typeof ctx.log === 'function') ctx.log(tag, msg, meta); },
    });
}

function buildSeamlessStore(ctx, fileOverride) {
    const runtimePaths = safeRequire('../../src/config/runtime-paths');
    const file = fileOverride || (runtimePaths && typeof runtimePaths.getDataFile === 'function'
        ? runtimePaths.getDataFile('pet-travel-rider-state.json') : '');
    if (!file) return null;
    const fs = require('node:fs');
    const path = require('node:path');
    const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
    const write = (obj) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj)); };
    // 多个 worker 同时 claim 是读-改-写竞态，用锁文件串行化。
    const withLock = (fn) => {
        const lockFile = `${file}.lock`;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        let fd = null;
        for (let i = 0; i < 50 && fd === null; i++) {
            try { fd = fs.openSync(lockFile, 'wx'); }
            catch {
                try { if (Date.now() - fs.statSync(lockFile).mtimeMs > 10000) fs.unlinkSync(lockFile); } catch { /* 锁刚释放 */ }
                Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
            }
        }
        try { return fn(); }
        finally { if (fd !== null) { try { fs.closeSync(fd); } catch { /* ignore */ } try { fs.unlinkSync(lockFile); } catch { /* ignore */ } } }
    };
    const cleanClaims = (claims) => [...new Set((Array.isArray(claims) ? claims : []).map(String).filter(Boolean))];
    return {
        read,
        writeRider(riderEnd, nowSec, slots) {
            withLock(() => {
                const cur = read() || {};
                const keepClaims = number(cur.riderEnd) === riderEnd ? cleanClaims(cur.claims) : [];
                write({ riderEnd, updatedAt: nowSec, slots: slots || SEAMLESS_SLOTS, claims: keepClaims });
            });
        },
        claim(riderEnd, accountId) {
            const id = String(accountId || '');
            if (!id) return false; // 空身份不占名额，也不许全员共用一个名额；hold 到本轮排班结束自然解除
            return withLock(() => {
                const cur = read() || {};
                if (number(cur.riderEnd) !== riderEnd) return false;
                const claims = cleanClaims(cur.claims);
                if (claims.includes(id)) return true;
                if (claims.length >= (number(cur.slots) || SEAMLESS_SLOTS)) return false;
                claims.push(id);
                write({ ...cur, claims });
                return true;
            });
        },
        release(riderEnd, accountId) {
            const id = String(accountId || '');
            if (!id) return;
            withLock(() => {
                const cur = read() || {};
                if (number(cur.riderEnd) !== riderEnd) return;
                write({ ...cur, claims: cleanClaims(cur.claims).filter((x) => x !== id) });
            });
        },
    };
}

// 明信片互送登记表：各号登记自己同游配置里的 uid，读时取并集。
// 条目 7 天没刷新就过期，避免配置改了旧 uid 还留在互送范围里。
const CARD_PEER_TTL_MS = 7 * 24 * 3600 * 1000;
function buildCardPeerStore(ctx) {
    const runtimePaths = safeRequire('../../src/config/runtime-paths');
    const file = runtimePaths && typeof runtimePaths.getDataFile === 'function'
        ? runtimePaths.getDataFile('pet-travel-card-peers.json') : '';
    if (!file) return null;
    const fs = require('node:fs');
    const path = require('node:path');
    const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
    return {
        register(accountId, uids) {
            const now = Date.now();
            const cur = read();
            if (Array.isArray(uids) && uids.length) {
                // 宿主 ctx.accountId 实测未注入，用 uid 集合签名作键：
                // 大号登记 8 小号、小号登记大号，两条记录并集即 9 号。
                const key = accountId ? String(accountId) : [...new Set(uids.map(String))].sort().join(',');
                cur[key] = { uids: [...new Set(uids.map(String))], updatedAt: now };
            }
            const alive = {};
            const union = new Set();
            for (const [key, entry] of Object.entries(cur)) {
                if (!entry || now - number(entry.updatedAt) > CARD_PEER_TTL_MS) continue;
                alive[key] = entry;
                for (const uid of entry.uids || []) union.add(String(uid));
            }
            try {
                fs.mkdirSync(path.dirname(file), { recursive: true });
                fs.writeFileSync(file, JSON.stringify(alive));
            } catch { /* 登记失败不阻塞本轮，退回自己配置范围 */ }
            return [...union];
        },
    };
}

function createTravelAutomation(ctx) {
    let service = null;
    const initialClaimState = { done: false };
    const collectCheckState = { lastAt: 0 };
    let timerStarted = false;
    let lastIntervalMs = 0;
    const getAutomation = typeof ctx.getAutomation === 'function' ? ctx.getAutomation : () => ({});

    const getService = () => {
        if (!service) service = buildTravelService(ctx);
        return service;
    };

    const log = (tag, msg, meta) => {
        const accountId = resolveAccountId(ctx);
        const enriched = accountId ? { ...(meta || {}), accountId } : meta;
        if (ctx && typeof ctx.log === 'function') ctx.log(tag, msg, enriched);
        else if (typeof console !== 'undefined' && console.log) console.log(`[${tag}] ${msg}`);
    };

    // 单轮定时器回调：注入 worker 进程内的旅行服务（连接上下文由 sendMsgAsync 持有）。
    async function runTravelTick() {
        if (!ctx || typeof ctx.isReady !== 'function' || !ctx.isReady()) return;
        const automation = getAutomation() || {};
        if (!isTravelAutomationEnabled(automation)) {
            if (ctx.scheduler) {
                ctx.scheduler.clear('travel_initial');
                ctx.scheduler.clear('travel_interval');
                lastIntervalMs = 0;
            }
            return;
        }
        const svc = getService();
        const utils = safeRequire('../../src/utils/utils');
        const deps = {
            // 自动化只读 trip 分区，不每轮全量读（背包/日记/藏品状态都不需要）。
            getTravelActivity: () => svc.getTravelTrip(),
            getTravelPass: () => svc.getTravelPass(),
            claimTravelLetter: () => svc.claimTravelLetter(),
            claimTravelSettle: () => svc.claimTravelSettle(),
            claimTravelPass: () => svc.claimTravelPass(),
            buyTravelFood: (goodsId, count) => svc.buyTravelFood(goodsId, count),
            placeTravelItem: (input) => svc.placeTravelItem(input),
            withdrawTravelDog: () => svc.withdrawTravelDog(),
            deployTravelDog: (dogId) => svc.deployTravelDog(dogId),
            sendTravelInvite: (uid) => svc.sendTravelInvite(uid),
            getTravelCardInbox: () => svc.getTravelCardInbox(),
            giftTravelCard: (uid, cardId) => svc.giftTravelCard(uid, cardId),
            requestTravelCard: (uid, cardId) => svc.requestTravelCard(uid, cardId),
            claimTravelCardGift: (message) => svc.claimTravelCardGift(message),
            agreeTravelCardRequest: (message) => svc.agreeTravelCardRequest(message),
            getTravelCardHolders: (cardId) => svc.getTravelCardHolders(cardId),
            getTravelCardQuota: () => svc.getTravelCardQuota(),
            claimTravelInitialItem: () => svc.claimTravelInitialItem(),
            initialClaimState,
            getBookProgress: () => svc.getBookProgress(),
            claimBookProgressReward: (target) => svc.claimBookProgressReward(target),
            getCollectionActivationCandidates: () => svc.getCollectionActivationCandidates(),
            activateCollection: (id) => svc.activateCollection(id),
            getCollectionScoreRewardCandidates: () => svc.getCollectionScoreRewardCandidates(),
            claimCollectionScoreReward: () => svc.claimCollectionScoreReward(),
            collectCheckState,
            accountId: resolveAccountId(ctx),
            seamless: buildSeamlessStore(ctx),
            cardPeers: buildCardPeerStore(ctx),
            scheduleTravelTick: (delayMs, label) => {
                if (ctx.scheduler && typeof ctx.scheduler.setTimeoutTask === 'function') {
                    ctx.scheduler.setTimeoutTask(`travel_${label || 'once'}`, Math.max(1000, delayMs), () => {
                        runTravelTick().catch(() => null);
                    });
                }
            },
            getServerTimeSec: utils && utils.getServerTimeSec ? utils.getServerTimeSec : undefined,
            log,
        };
        const lock = ctx.lock;
        const runOnce = async () => {
            try {
                await runTravelAutomation(automation, deps);
            } catch (error) {
                log('活动', `宠物旅行自动化本轮异常: ${(error && error.message) || error}`, {
                    module: 'activity', event: '宠物旅行自动', result: 'error',
                });
            }
        };
        if (lock && typeof lock === 'function') {
            await lock('travel', runOnce);
        } else if (lock && typeof lock.runExclusive === 'function') {
            await lock.runExclusive('travel', runOnce);
        } else {
            await runOnce();
        }
    }

    function startSweepTimer() {
        if (!ctx || typeof ctx.isReady !== 'function' || !ctx.isReady()) return;
        const automation = getAutomation() || {};
        if (!isTravelAutomationEnabled(automation)) {
            if (ctx.scheduler) {
                ctx.scheduler.clear('travel_initial');
                ctx.scheduler.clear('travel_interval');
            }
            lastIntervalMs = 0;
            timerStarted = false;
            return;
        }
        if (!ctx.scheduler) return;
        if (typeof ctx.scheduler.has === 'function' && ctx.scheduler.has('travel_interval') && lastIntervalMs === TRAVEL_CHECK_INTERVAL_MS) return;
        ctx.scheduler.clear('travel_initial');
        ctx.scheduler.clear('travel_interval');
        lastIntervalMs = TRAVEL_CHECK_INTERVAL_MS;
        timerStarted = true;
        ctx.scheduler.setTimeoutTask('travel_initial', TRAVEL_INITIAL_DELAY_MS, () => {
            runTravelTick().catch(() => null);
        });
        ctx.scheduler.setIntervalTask('travel_interval', TRAVEL_CHECK_INTERVAL_MS, () => {
            runTravelTick().catch(() => null);
        }, { phaseMs: TRAVEL_CHECK_PHASE_MS });
    }

    function stopSweepTimer() {
        if (ctx && ctx.scheduler) {
            ctx.scheduler.clear('travel_initial');
            ctx.scheduler.clear('travel_interval');
        }
        lastIntervalMs = 0;
        timerStarted = false;
    }

    // worker 的 api_call 分发（宿主 worker.js 需加 petTravel* 转发 case，见 host-patch/）。
    // provider 经 callWorkerApi 调这些方法。
    const api = {
        petTravelGetState: () => getService().getTravelActivity(),
        petTravelGetMap: () => getService().getTravelMap(),
        petTravelGetDiaries: () => getService().getTravelDiaries(),
        petTravelGetPass: () => getService().getTravelPass(),
        petTravelClaimPass: () => getService().claimTravelPass(),
        petTravelUnlockPassAdvanced: () => getService().unlockTravelPassAdvanced(),
        petTravelPlace: (input) => getService().placeTravelItem(input || {}),
        petTravelSendInvite: (uid) => getService().sendTravelInvite(uid),
        petTravelAcceptInvite: (uid) => getService().acceptTravelInvite(uid),
        petTravelRefuseInvite: (uid) => getService().refuseTravelInvite(uid),
        petTravelClaimInitial: () => getService().claimTravelInitialItem(),
        petTravelClaimLetter: () => getService().claimTravelLetter(),
        petTravelClaimSettle: () => getService().claimTravelSettle(),
        petTravelBuyFood: (goodsId, count) => getService().buyTravelFood(goodsId, count),
        petTravelWithdrawDog: () => getService().withdrawTravelDog(),
        petTravelDeployDog: (dogId) => getService().deployTravelDog(dogId),
        petTravelUnlockCard: (cardId) => getService().unlockTravelCard(cardId),
        petTravelGetCardHolders: (cardId) => getService().getTravelCardHolders(cardId),
        petTravelGetCardQuota: () => getService().getTravelCardQuota(),
        petTravelGetCardInbox: () => getService().getTravelCardInbox(),
        petTravelGiftCard: (uid, cardId) => getService().giftTravelCard(uid, cardId),
        petTravelRequestCard: (uid, cardId) => getService().requestTravelCard(uid, cardId),
        petTravelClaimCardGift: (message) => getService().claimTravelCardGift(message),
        petTravelAgreeCardRequest: (message) => getService().agreeTravelCardRequest(message),
        petTravelClaimBookProgress: (target) => getService().claimBookProgressReward(target),
        petTravelActivateCollection: (id) => getService().activateCollection(id),
        petTravelClaimCollectionScore: () => getService().claimCollectionScoreReward(),
        petTravelUpgradeCollection: (id) => getService().upgradeCollection(id),
        petTravelSetCollectionDisplay: (id, displayed) => getService().setCollectionDisplay(id, displayed),
        petTravelRunTick: () => runTravelTick().then(() => ({ ok: true })),
    };

    return {
        automation: {
            startSweepTimer,
            stopSweepTimer,
            dispose: stopSweepTimer,
            getAutomation,
            api,
            runTravelTick,
            isEnabled: () => {
                return isTravelAutomationEnabled(getAutomation() || {});
            },
        },
        api,
        runTravelTick,
        startSweepTimer,
        stopSweepTimer,
        dispose: stopSweepTimer,
        getService,
    };
}

module.exports = {
    createBagItemsReader,
    extractBagItems,
    createTravelAutomation,
    buildSeamlessStore,
    resolveAccountId,
    runTravelAutomation,
    startTrip,
    runInviter,
    runRider,
    runBoth,
    isFastCarInvite,
    isPendingReceivedInvite,
    sortReceivedInvites,
    checkCompanionConfig,
    parseDogPref,
    recordCarSpecies,
    carSpecies,
    isTravelAutomationEnabled,
    isActivityActive,
    rankTravelDogs,
    canTravel,
    canGuard,
    pickTravelFood,
    pickCheapestFood,
    pickTravelToy,
    pickRiderDog,
    resolveDepartDogName,
    isAnyDepartDog,
    companionRole,
    parseUidList,
    beijingHour,
    isTraveling,
    TRAVEL_AUTOMATION_KEYS,
    TRAVEL_CHECK_INTERVAL_MS,
    TRAVEL_CHECK_PHASE_MS,
    TRAVEL_INITIAL_DELAY_MS,
    CURRENCY_SWITCH,
};
