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
 *
 * 通用版配置（与宿主 store.js 通用配置层同口径）：主开关默认关，子开关默认开，
 * 付费货币（点券/钻石）与同游邀请/接受默认关；邀请/接受必须填 uid 名单，
 * 名单为空时安全跳过，绝不退化为邀请/接受全部好友。存量 travel_companion_*
 * 在通用键缺失时派生兜底（inviter/both 的 target→邀请名单，rider/both 的
 * whitelist→接受名单），与宿主派生同规则。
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

/** 子开关默认值（与 plugin.json / 宿主 store.js 一致）：缺失时按此补，显式值不覆盖。 */
const TRAVEL_SWITCH_DEFAULTS = {
    travel_auto_claim_letter: true,
    travel_auto_claim_settle: true,
    travel_auto_claim_pass: true,
    travel_auto_claim_initial: true,
    travel_auto_claim_card: true,
    travel_auto_start_trip: true,
    travel_auto_guard_swap: true,
    travel_auto_buy_food: true,
    travel_auto_buy_allow_gold: true,
    travel_auto_buy_allow_coupon: false,
    travel_auto_buy_allow_diamond: false,
    travel_auto_invite: false,
    travel_auto_accept_invite: false,
};

/** 能单独拉起一轮自动化的动作开关（守护换岗/买食物只是出发的附属开关，不单独算）。 */
const TRAVEL_AUTOMATION_KEYS = [
    'travel_auto_claim_letter',
    'travel_auto_claim_settle',
    'travel_auto_claim_pass',
    'travel_auto_claim_initial',
    'travel_auto_claim_card',
    'travel_auto_start_trip',
    'travel_auto_invite',
    'travel_auto_accept_invite',
];

function parseUidList(value) {
    const seen = new Set();
    const result = [];
    for (const uid of String(value == null ? '' : value).split(/[^\d]+/)) {
        if (!uid || seen.has(uid)) continue;
        seen.add(uid);
        result.push(uid);
    }
    return result;
}

/**
 * 生效配置解析：先做存量 companion → 通用键派生（仅通用键缺失时，
 * 与宿主 deriveTravelGenericFromCompanion 同规则：开关与名单两个键
 * 都缺失才派生，通用键一旦存在哪怕明确关闭/空名单也不再派生），
 * 再给缺失的子开关补默认值。返回新对象，不改入参。
 */
function resolveTravelConfig(automation) {
    const raw = automation && typeof automation === 'object' ? automation : {};
    const auto = { ...raw };
    const has = (key) => Object.prototype.hasOwnProperty.call(raw, key);
    const role = raw.travel_companion_role;
    if (!has('travel_auto_invite') && !has('travel_auto_invite_uids')
        && (role === 'inviter' || role === 'both')) {
        const uids = parseUidList(raw.travel_companion_target_uid);
        if (uids.length) {
            auto.travel_auto_invite = true;
            auto.travel_auto_invite_uids = uids.join(',');
        }
    }
    if (!has('travel_auto_accept_invite') && !has('travel_auto_accept_uids')
        && (role === 'rider' || role === 'both')) {
        const uids = parseUidList(raw.travel_companion_whitelist);
        if (uids.length) {
            auto.travel_auto_accept_invite = true;
            auto.travel_auto_accept_uids = uids.join(',');
        }
    }
    for (const [key, value] of Object.entries(TRAVEL_SWITCH_DEFAULTS)) {
        if (auto[key] === undefined) auto[key] = value;
    }
    if (auto.travel_auto_invite_uids === undefined) auto.travel_auto_invite_uids = '';
    if (auto.travel_auto_accept_uids === undefined) auto.travel_auto_accept_uids = '';
    return auto;
}

/**
 * 同游目标解析：开关开且名单非空才有目标，否则空数组表示安全跳过——
 * 未填名单绝不退化为全部好友。入参可以是原始或已解析的配置。
 */
function resolveTravelInviteTargets(automation) {
    const auto = resolveTravelConfig(automation);
    return {
        inviteUids: auto.travel_auto_invite === true ? parseUidList(auto.travel_auto_invite_uids) : [],
        acceptUids: auto.travel_auto_accept_invite === true ? parseUidList(auto.travel_auto_accept_uids) : [],
    };
}

/**
 * 配置自检：邀请/接受开关开着但名单为空时本轮会安全跳过，告警出来
 * 而不是静默不跑；存量 companion 名单还在但 role 已被冲成 none/缺失、
 * 通用键也没派生出来时同样告警。返回告警文案数组（空 = 正常）。
 */
function checkTravelConfig(automation) {
    const warnings = [];
    if (!automation || typeof automation !== 'object') return warnings;
    const auto = resolveTravelConfig(automation);
    if (auto.travel_auto_invite === true && !parseUidList(auto.travel_auto_invite_uids).length) {
        warnings.push('同游配置不完整：travel_auto_invite 已开启但 travel_auto_invite_uids 为空，本轮不会邀请任何人（名单为空绝不退化为全部好友）');
    }
    if (auto.travel_auto_accept_invite === true && !parseUidList(auto.travel_auto_accept_uids).length) {
        warnings.push('同游配置不完整：travel_auto_accept_invite 已开启但 travel_auto_accept_uids 为空，本轮不会接受任何邀请（名单为空绝不退化为全部好友）');
    }
    const role = automation.travel_companion_role;
    const hasLegacyList = parseUidList(automation.travel_companion_target_uid).length
        || parseUidList(automation.travel_companion_whitelist).length;
    if (hasLegacyList && role !== 'inviter' && role !== 'rider' && role !== 'both'
        && auto.travel_auto_invite !== true && auto.travel_auto_accept_invite !== true) {
        warnings.push(`同游配置可能被冲：travel_companion_role=${JSON.stringify(role ?? null)}`
            + ' 但存量 target/whitelist 还有值且通用邀请/接受未生效，请在同游页按通用键重新保存');
    }
    return warnings;
}

// 配置告警按天去重（进程内）：10 分钟一轮不刷屏，配置修好前每天提醒一次。
const configWarnLogged = new Set();
// 初始道具领取结果按天去重（进程内）：状态里没有可判字段，每轮尝试，
// 成功/失败都只记一次日志，不刷屏。
const initialClaimLogged = new Set();

// 宿主 worker ctx 把账号 id 放在 ctx.env.accountId()（FARM_ACCOUNT_ID），
// 不是 ctx.accountId。读错位置会让所有号共用空身份。
function resolveAccountId(ctx) {
    try {
        if (ctx && ctx.env && typeof ctx.env.accountId === 'function') return String(ctx.env.accountId() || '');
        if (ctx && typeof ctx.accountId === 'function') return String(ctx.accountId() || '');
    } catch { /* 身份读不到按空处理 */ }
    return '';
}

/**
 * 收到的邀请 state 是车主行程状态，不是待处理标记：2026-12-13 实测
 * 1/3/4/8/9 都是可上车的邀请。received 列表里出现的邀请一律视为
 * 待处理，不按 state 白名单过滤；上车 companion_flag 必须原样填
 * 这个 state，填 1 会报邀请失效。失效邀请由服务端拒绝后逐张试下一张。
 */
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

function isTravelAutomationEnabled(automation) {
    if (!automation || automation.travel_auto_enabled !== true) return false;
    const auto = resolveTravelConfig(automation);
    return TRAVEL_AUTOMATION_KEYS.some((key) => auto[key] === true);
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
 * state 先归 0 而倒计时还没走完，以及倒计时走完
 * （restEndTime 已过、restRemainingSec=0）但 state 仍停在 3 不翻回
 * （2026-12-12 实测歇够后 state 一直是 3，按旧判定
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
 * 接车食物：行程时长由车头决定，乘客带什么不影响，选最便宜的已解锁食物；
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

// 一轮自动化；依赖全部注入，便于单测且不直接绑定 worker。
async function runTravelAutomation(rawAutomation, deps) {
    // 生效配置：存量 companion 派生 + 子开关默认值，后续一律读它。
    const automation = resolveTravelConfig(rawAutomation);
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
    const summary = { letters: 0, settle: 0, pass: 0, initial: 0, bought: 0, trip: 0, guard: 0, invited: 0, companion: 0, cards: 0, errors: 0 };
    const run = async (title, action, fn) => {
        try {
            return await fn();
        } catch (error) {
            summary.errors++;
            tlog(`${title}失败: ${(error && error.message) || error}`, 'error', { action });
            return null;
        }
    };

    for (const warning of checkTravelConfig(rawAutomation)) {
        const dedupeKey = `${todayKey()}:${warning}`;
        if (configWarnLogged.has(dedupeKey)) continue;
        configWarnLogged.add(dedupeKey);
        tlog(warning, 'error', { action: 'travel-config-check' });
    }

    if (!isTravelAutomationEnabled(rawAutomation)) {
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


    // 3.5) 领初始道具：状态里没有可判字段（service/state 无 initial 标记），
    //      每轮尝试一次；已领过时服务端会报错，成功/失败日志都按天去重不刷屏，
    //      失败不计入 summary.errors（多半只是已领过）。宿主未提供该能力时跳过。
    if (automation.travel_auto_claim_initial === true
        && typeof deps.claimTravelInitialItem === 'function') {
        const accountKey = String(deps.accountId || '');
        try {
            await deps.claimTravelInitialItem();
            summary.initial++;
            const dedupeKey = `${accountKey}:${todayKey()}:initial-ok`;
            if (!initialClaimLogged.has(dedupeKey)) {
                initialClaimLogged.add(dedupeKey);
                tlog('已领取宠物旅行初始道具', 'success', { action: 'claim-initial' });
            }
            await pause(STEP_SPACER_MS);
            try { await refresh(); } catch { /* 刷新失败继续用旧状态，出发前还会复查 */ }
        } catch (error) {
            const dedupeKey = `${accountKey}:${todayKey()}:initial-error`;
            if (!initialClaimLogged.has(dedupeKey)) {
                initialClaimLogged.add(dedupeKey);
                tlog(`领取初始道具未成功（可能已领过）: ${(error && error.message) || error}`, 'skip', { action: 'claim-initial' });
            }
        }
    }

    // 3.6) 明信片社交（travel_auto_claim_card 控制）：收赠卡不看名单；
    //      同意求卡 / 赠重复卡 / 索要缺卡的对象 = 邀请名单 ∪ 接受名单，
    //      并保留登记表并集（各号登记自己名单里的 uid，读时取并集，
    //      单看自己配置互送不到的人靠登记补齐）。并集含自己也无妨：
    //      赠卡候选排除持卡人、索要候选只找缺卡的持卡人，都不会选到自己。
    if (automation.travel_auto_claim_card === true
        && typeof deps.getTravelCardInbox === 'function') {
        const inviteUids = parseUidList(automation.travel_auto_invite_uids);
        const acceptUids = parseUidList(automation.travel_auto_accept_uids);
        let registered = [];
        if (deps.cardPeers && typeof deps.cardPeers.register === 'function') {
            try { registered = deps.cardPeers.register(deps.accountId || '', [...inviteUids, ...acceptUids]) || []; } catch { registered = []; }
        }
        // 赠送顺序：邀请名单在前、接受名单次之、登记并集补齐。
        const peers = [...new Set([...inviteUids, ...acceptUids, ...registered.map(String)])];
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
        if (peers.length) {
            const quota = typeof deps.getTravelCardQuota === 'function'
                ? await run('读取明信片额度', 'card-quota', () => deps.getTravelCardQuota()) : null;
            let giveLeft = quota ? number(quota.giveLeft) : 0;
            let askLeft = quota ? number(quota.askLeft) : 0;
            // 赠重复卡：查好友持有，只送给名单里没这张的人。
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
            // 索要缺卡：额度有限，找到第一个名单持有者就索要。每轮最多试 12 次防刷接口。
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

    // 4) 出游与同游（通用版）：
    //    - 已在旅行中：邀请窗口未关时给邀请名单里还没上车的人补发邀请。
    //    - 空闲：先按接受名单接车（邀请窗口会过期，优先于自己出发），
    //      没接上再按自动出发开关自己出发，出发后按邀请名单邀请。
    //    邀请/接受名单为空时各自安全跳过，绝不退化为全部好友。
    const ctx = {
        summary, tlog, skip, run, pause,
        refresh: async () => { state = await refresh(); return state; },
        getState: () => state,
        serverTimeSec: () => (typeof getServerTimeSec === 'function' ? getServerTimeSec() : Math.floor(Date.now() / 1000)),
    };
    const { inviteUids, acceptUids } = resolveTravelInviteTargets(automation);
    if (isTraveling(state)) {
        const left = number(state && state.trip && state.trip.remainingSec);
        const deadline = number(state && state.inviteDeadline);
        const aboard = new Set(((state && state.companions) || []).map((row) => String(row.uid)));
        const pendingTargets = inviteUids.filter((uid) => !aboard.has(uid));
        if (pendingTargets.length && (deadline <= 0 || ctx.serverTimeSec() <= deadline)) {
            await inviteCompanions(automation, deps, state, ctx, inviteUids);
            state = ctx.getState();
        } else {
            skip('traveling', `已有宠物犬在旅行中${left > 0 ? `（剩余 ${Math.ceil(left / 60)} 分钟）` : ''}，跳过本次出发`);
        }
    } else if (isSettlePending(state)) {
        skip('settle-pending', '游历结算待领取，先结算再出发/接车');
    } else {
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`出发前刷新状态失败: ${(error && error.message) || error}`, 'error', { action: 'refresh' });
            state = null;
        }
        if (state && isTraveling(state)) {
            skip('traveling', '出发前复查发现已有宠物犬在旅行中，跳过本次出发');
        } else if (state && isSettlePending(state)) {
            skip('settle-pending', '出发前复查发现游历结算待领取，先结算再出发/接车');
        } else if (state) {
            let boarded = false;
            if (acceptUids.length) {
                boarded = await acceptInviteFromList(automation, deps, state, ctx, acceptUids);
                state = ctx.getState();
            }
            if (!boarded && state && !isTraveling(state)) {
                if (automation.travel_auto_start_trip === true) {
                    const departed = await startTrip(automation, deps, state, ctx);
                    state = ctx.getState();
                    if (departed && inviteUids.length) {
                        // 出发后重读状态再邀请：已上车/已发邀请以新快照为准。
                        try { state = await refresh(); } catch { /* 刷新失败用旧状态邀请，不阻塞 */ }
                        await inviteCompanions(automation, deps, state, ctx, inviteUids);
                        state = ctx.getState();
                    }
                } else {
                    skip('start-trip-off', '自动出发开关未开启，空闲时不出发');
                }
            }
        }
    }

    tlog(`宠物旅行自动化本轮结束：领信 ${summary.letters}、结算 ${summary.settle}、战令 ${summary.pass}、初始道具 ${summary.initial}、购买 ${summary.bought}、出发 ${summary.trip}、换岗 ${summary.guard}、邀请 ${summary.invited}、接车 ${summary.companion}、明信片 ${summary.cards}、异常 ${summary.errors}`,
        summary.errors ? 'error' : 'ok', summary);
    return { skipped: false, ...summary };
}

// 出发这一步：按加点降序找狗 → 选高等级食物（缺货则按货币开关买）→ 选有库存的玩具 → PlaceItem → 换另一只狗看护。
async function startTrip(automation, deps, initialState, ctx) {
    const { summary, tlog, skip, run, pause, refresh, getState } = ctx;
    let state = initialState;
    let didWithdraw = false;

    // 通用版选狗：只按旅行加点降序，不排除任何犬种。
    const rank = (dogs) => rankTravelDogs(dogs);

    // 最高加点的狗正在守护时先收回（要的是让高加点狗去旅行，而不是让它一直看家）。
    let ranked = rank(state && state.dogs);
    const top = ranked[0];
    if (automation.travel_auto_guard_swap === true && top && top.guarding === true && canTravel({ ...top, guarding: false })) {
        const result = await run('收回守护中的高加点宠物犬', 'withdraw-guard', () => deps.withdrawTravelDog());
        if (!result) return false;
        didWithdraw = true;
        tlog(`已收回守护中的「${top.name || top.id}」，重新按旅行加点选狗`, 'success', { action: 'withdraw-guard', dogId: top.id });
        await pause(STEP_SPACER_MS);
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`收回后刷新状态失败: ${(error && error.message) || error}，本轮不出发`, 'error', { action: 'refresh' });
            return false;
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
        return false;
    }

    // 食物：已解锁的高等级优先；选中那份库存为 0 时按允许货币买 1 份，买完重读确认。
    let food = pickTravelFood(state, automation);
    if (!food) {
        skip('no-food', '没有已解锁且可购买（货币开关允许）的行囊食物，跳过出发');
        return false;
    }
    if (number(food.owned) <= 0) {
        if (automation.travel_auto_buy_food !== true || !food.shop || !(food.shop.goodsId || food.shop.goods_id)) {
            skip('no-food', '高等级食物库存为 0 且不允许自动购买，跳过出发');
            return false;
        }
        const bought = await run(`购买「${food.name || food.id}」`, 'buy-food', () => deps.buyTravelFood((food.shop.goodsId || food.shop.goods_id), 1));
        if (!bought) return false;
        summary.bought++;
        tlog(`已购买「${food.name || food.id}」×1（${food.currency || (food.shop && food.shop.currency_id) || ''} ${number(food.price)}）`, 'success', { action: 'buy-food', goodsId: (food.shop.goodsId || food.shop.goods_id) });
        await pause(STEP_SPACER_MS);
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`购买后刷新状态失败: ${(error && error.message) || error}，本轮不出发`, 'error', { action: 'refresh' });
            return false;
        }
        const fresh = ((state && state.foods) || []).find((row) => String(row.id) === String(food.id));
        if (!fresh || number(fresh.owned) <= 0) {
            summary.errors++;
            tlog(`购买后「${food.name || food.id}」库存仍为 0，本轮不出发`, 'error', { action: 'buy-food' });
            return false;
        }
        food = fresh;
        ranked = rank(state && state.dogs);
        if (!ranked.some((row) => String(row.id) === String(dog.id) && canTravel(row))) {
            skip('dog-state-changed', '购买后宠物犬状态变化，本轮不出发，下一轮重新选狗');
            return false;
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
    if (!trip) return false;
    summary.trip++;
    tlog(`已出发：「${dog.name || dog.id}」带「${food.name || food.id}」×1${toy ? ` + 「${toy.name || toy.id}」×1` : '（无玩具库存，不带玩具）'}`, 'success', {
        action: 'place-item', dogId: dog.id, foodId: food.id, toyId: toy ? toy.id : '',
    });

    // 收回过守护狗就要补一个看护位：从剩下的空闲狗里按加点降序挑「另一条狗」。
    if (!didWithdraw || automation.travel_auto_guard_swap !== true) return true;
    await pause(STEP_SPACER_MS);
    try { state = await refresh(); } catch (error) {
        summary.errors++;
        tlog(`出发后刷新状态失败: ${(error && error.message) || error}，本轮不换岗`, 'error', { action: 'refresh' });
        return true;
    }
    const guard = rankTravelDogs((getState() && getState().dogs) || (state && state.dogs))
        .find((row) => canGuard(row, dog.id));
    if (!guard) {
        skip('no-guard', '出发后没有另一条空闲宠物犬可看守');
        return true;
    }
    const deployed = await run('启用另一条宠物犬看护', 'deploy-guard', () => deps.deployTravelDog(guard.id));
    if (!deployed) return true;
    summary.guard++;
    tlog(`已让「${guard.name || guard.id}」接替看护`, 'success', { action: 'deploy-guard', dogId: guard.id });
    return true;
}

function isSettlePending(state) {
    return (state && state.settlePending) === true
        || (state && state.trip && state.trip.settlePending) === true;
}

/**
 * 出发兜底：settlePending 判 false 但服务端其实有未领结算时，派狗会报
 * 1049003「当前不能调整行囊」（2026-12-12 实证，手动领结算后才出发）。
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

/** 收回守护狗出发后补看护位：按加点降序挑另一条空闲狗。 */
async function deployReplacementGuard(deps, state, ctx, tripDogId) {
    const { summary, tlog, skip, run } = ctx;
    const guard = rankTravelDogs(state && state.dogs).find((row) => canGuard(row, tripDogId));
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
 * 出发后按邀请名单邀请同游：已上车的不再邀；已发邀请待响应的不重复发，
 * 但单张邀请 30 分钟过期、上车窗口 1 小时，出发满 30 分钟后补发一张
 * 新的覆盖窗口后半段。名单为空由调用方保证不进来（安全跳过）。
 */
async function inviteCompanions(automation, deps, state, ctx, inviteUids) {
    const { summary, tlog, skip, run, pause } = ctx;
    if (!inviteUids.length) return;
    if (typeof deps.sendTravelInvite !== 'function') {
        skip('invite-no-api', '宿主未提供发邀请能力，无法邀请同游');
        return;
    }
    const aboard = new Set(((state && state.companions) || []).map((row) => String(row.uid)));
    const sentRows = new Map(((state && state.invites && state.invites.sent) || [])
        .map((row) => [String(row.uid), row]));
    const beginSec = number(state && state.trip && state.trip.beginTime);
    const elapsedSec = beginSec > 0 ? ctx.serverTimeSec() - beginSec : 0;
    const resendWindow = elapsedSec >= 30 * 60;
    for (const targetUid of inviteUids) {
        if (aboard.has(targetUid)) continue;
        const sentRow = sentRows.get(targetUid);
        if (sentRow && number(sentRow.state) === 6) continue;
        if (sentRow && sentRow.pending === true && !resendWindow) continue;
        const sent = await run('邀请同游', 'send-invite', () => deps.sendTravelInvite(targetUid));
        if (!sent) continue;
        summary.invited++;
        tlog(`已邀请 uid ${targetUid} 同游，邀请 ${number(sent.expireMinutes) || 30} 分钟内有效`, 'success', { action: 'send-invite', uid: targetUid });
        await pause(STEP_SPACER_MS);
    }
}

/**
 * 按接受名单接车：只接名单内 uid 的待处理邀请（不看行程时长、不等
 * 上车点，收到即可上），带同游字段出发即完成接受。选狗与自己出发
 * 同口径（旅行加点降序、守护换岗），食物选最便宜的。名单为空由
 * 调用方保证不进来（安全跳过，绝不接全部好友的车）。
 * 返回本轮是否已上车。
 */
async function acceptInviteFromList(automation, deps, initialState, ctx, acceptUids) {
    const { summary, tlog, skip, run, pause, refresh } = ctx;
    let state = initialState;
    const allReceived = (state && state.invites && state.invites.received) || [];
    const rejectReason = (row) => {
        if (!isPendingReceivedInvite(row)) return `state=${number(row.state)} 非待处理`;
        if (!row.inviteCode) return '无邀请码';
        if (!acceptUids.includes(String(row.uid))) return '不在接受名单';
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
        skip('no-invite', '当前没有接受名单内好友的同游邀请');
        return false;
    }

    // 选狗：旅行加点最高者；最高者守护中且守护换岗开着时先收回再选。
    let didWithdraw = false;
    let ranked = rankTravelDogs(state && state.dogs);
    const top = ranked[0];
    if (automation.travel_auto_guard_swap === true && top && top.guarding === true
        && canTravel({ ...top, guarding: false })) {
        const result = await run('收回守护中的高加点宠物犬', 'withdraw-guard', () => deps.withdrawTravelDog());
        if (!result) return false;
        didWithdraw = true;
        tlog(`已收回守护中的「${top.name || top.id}」，重新按旅行加点选狗接车`, 'success', { action: 'withdraw-guard', dogId: top.id });
        await pause(STEP_SPACER_MS);
        try { state = await refresh(); } catch (error) {
            summary.errors++;
            tlog(`收回后刷新状态失败: ${(error && error.message) || error}，本轮不接车`, 'error', { action: 'refresh' });
            return false;
        }
        ranked = rankTravelDogs(state && state.dogs);
    }
    const dog = ranked.find((row) => canTravel(row));
    if (!dog) {
        skip('no-accept-dog', '没有可接车的空闲宠物犬（都在旅行、休息、疲劳或守护中）');
        if (didWithdraw && top) {
            const restored = await run('恢复守护位', 'deploy-guard', () => deps.deployTravelDog(top.id));
            if (restored) { summary.guard++; tlog(`收回后无狗可接车，已恢复「${top.name || top.id}」守护位`, 'success', { action: 'deploy-guard', dogId: top.id }); }
        }
        return false;
    }

    const acquired = await acquireFood(automation, deps, state, ctx, pickCheapestFood);
    if (!acquired) {
        if (didWithdraw) await deployReplacementGuard(deps, ctx.getState(), ctx, null);
        return false;
    }
    const freshDog = rankTravelDogs(acquired.state && acquired.state.dogs)
        .find((row) => String(row.id) === String(dog.id));
    if (!freshDog || !canTravel(freshDog)) {
        skip('dog-state-changed', '购买后宠物犬状态变化，本轮不接车，下一轮重新判断');
        if (didWithdraw) await deployReplacementGuard(deps, acquired.state, ctx, null);
        return false;
    }
    const toy = pickTravelToy(acquired.state);
    // 逐张试邀请：旧邀请可能已失效（服务端回「当前邀请已失效」），
    // 不能因为第一张失效就放弃后面新鲜的邀请。
    let trip = null;
    let usedInvite = received[0];
    for (const candidate of received) {
        usedInvite = candidate;
        trip = await run('接车出发', 'companion-place', () => placeWithSettleFallback(automation, deps, ctx, {
            foodId: acquired.food.id,
            toyId: toy ? toy.id : '',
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
    if (!trip) {
        if (didWithdraw) await deployReplacementGuard(deps, ctx.getState(), ctx, null);
        return false;
    }
    summary.companion++;
    summary.trip++;
    if (didWithdraw) {
        try {
            const freshState = await ctx.refresh();
            await deployReplacementGuard(deps, freshState, ctx, dog.id);
        } catch (error) {
            summary.errors++;
            tlog(`接车后刷新状态失败: ${(error && error.message) || error}，本轮不补看护位`, 'error', { action: 'refresh' });
        }
    }
    tlog(`已接车：「${dog.name || dog.id}」跟 ${usedInvite.nickname || usedInvite.uid} 同游（整段约 ${Math.round(number(usedInvite.durationSec) / 60)} 分钟）`, 'success', {
        action: 'companion-place', dogId: dog.id, uid: String(usedInvite.uid),
    });
    return true;
}

// ---- worker 侧组装：把宿主的真实服务接进旅行服务 ----
// 宿主模块按相对路径 require（插件装在 core/plugins/pet-travel/ 时）；
// 找不到时返回 null，服务层会用空实现兜底、写动作报明确错误。
function safeRequire(relativePath) {
    try { return require(relativePath); } catch { return null; }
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

    const getBagItems = async () => {
        if (ctx && ctx.game && typeof ctx.game.getBagItems === 'function') return ctx.game.getBagItems();
        if (warehouse && typeof warehouse.getBagItems === 'function') return warehouse.getBagItems();
        if (ctx && ctx.game && typeof ctx.game.getBag === 'function') {
            const bag = await ctx.game.getBag();
            return Array.isArray(bag) ? bag : (bag && bag.items) || [];
        }
        return [];
    };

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

// 明信片互送登记表：各号登记自己邀请/接受名单里的 uid，读时取并集。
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
                // 账号 id 读不到时用 uid 集合签名作键，各号登记记录并集即互送范围。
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
            getTravelActivity: () => svc.getTravelActivity(),
            getTravelPass: () => svc.getTravelPass(),
            claimTravelLetter: () => svc.claimTravelLetter(),
            claimTravelSettle: () => svc.claimTravelSettle(),
            claimTravelPass: () => svc.claimTravelPass(),
            claimTravelInitialItem: () => svc.claimTravelInitialItem(),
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
            accountId: resolveAccountId(ctx),
            cardPeers: buildCardPeerStore(ctx),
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
    createTravelAutomation,
    resolveAccountId,
    runTravelAutomation,
    startTrip,
    inviteCompanions,
    acceptInviteFromList,
    resolveTravelConfig,
    resolveTravelInviteTargets,
    checkTravelConfig,
    isPendingReceivedInvite,
    sortReceivedInvites,
    isTravelAutomationEnabled,
    isActivityActive,
    rankTravelDogs,
    canTravel,
    canGuard,
    pickTravelFood,
    pickCheapestFood,
    pickTravelToy,
    parseUidList,
    isTraveling,
    TRAVEL_AUTOMATION_KEYS,
    TRAVEL_SWITCH_DEFAULTS,
    TRAVEL_CHECK_INTERVAL_MS,
    TRAVEL_CHECK_PHASE_MS,
    TRAVEL_INITIAL_DELAY_MS,
    CURRENCY_SWITCH,

};
