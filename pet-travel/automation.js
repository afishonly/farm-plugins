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
];

function isTravelAutomationEnabled(automation) {
    return !!automation && automation.travel_auto_enabled === true
        && TRAVEL_AUTOMATION_KEYS.some((key) => automation[key] === true);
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
 * 能出游的狗：已解锁、状态空闲、不在休息倒计时、不疲劳、不在守护。
 * 休息判定同时看 state 与 restRemainingSec：服务端休息结束时间戳是权威值，
 * state 有可能先归 0 而倒计时还没走完（或反过来），两处任一命中都不出游。
 */
function canTravel(dog) {
    if (!dog || dog.unlocked !== true) return false;
    if (dog.busy === true || number(dog.state) === 2) return false;
    if (dog.resting === true || number(dog.state) === 3 || number(dog.restRemainingSec) > 0) return false;
    if (dog.fatigued === true || number(dog.state) === 4) return false;
    if (dog.guarding === true) return false;
    return number(dog.state) === 0;
}

/** 能看护的狗：除出游狗之外、已解锁且不在旅行/休息/疲劳中的空闲狗。 */
function canGuard(dog, tripDogId) {
    if (!dog || dog.unlocked !== true || String(dog.id) === String(tripDogId)) return false;
    if (dog.busy === true || number(dog.state) === 2) return false;
    if (dog.resting === true || number(dog.state) === 3 || number(dog.restRemainingSec) > 0) return false;
    if (dog.fatigued === true || number(dog.state) === 4) return false;
    return number(dog.state) === 0;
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
        if (!food.shop || !food.shop.goodsId) continue;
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
    const summary = { letters: 0, settle: 0, pass: 0, bought: 0, trip: 0, guard: 0, errors: 0 };
    const run = async (title, action, fn) => {
        try {
            return await fn();
        } catch (error) {
            summary.errors++;
            tlog(`${title}失败: ${(error && error.message) || error}`, 'error', { action });
            return null;
        }
    };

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

    // 2) 领游历结算：服务端按结算单算出 settlePending。
    //    本次旅行还在路上时 settle 是空的，绝不会误发 ClaimSettle。
    if (automation.travel_auto_claim_settle === true) {
        if ((state && state.settlePending) === true || (state && state.trip && state.trip.settlePending) === true) {
            const result = await run('领取游历结算', 'claim-settle', () => claimTravelSettle());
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

    // 4) 自动出游。
    if (automation.travel_auto_start_trip === true) {
        const traveling = isTraveling(state);
        if (traveling) {
            const left = number(state && state.trip && state.trip.remainingSec);
            skip('traveling', `已有宠物犬在旅行中${left > 0 ? `（剩余 ${Math.ceil(left / 60)} 分钟）` : ''}，跳过本次出发`);
        } else if ((state && state.settlePending) === true || (state && state.trip && state.trip.settlePending) === true) {
            skip('settle-pending', '游历结算待领取，先结算再出发');
        } else {
            try { await refresh(); } catch (error) {
                summary.errors++;
                tlog(`出发前刷新状态失败: ${(error && error.message) || error}`, 'error', { action: 'refresh' });
            }
            if (isTraveling(state)) {
                skip('traveling', '出发前复查发现已有宠物犬在旅行中，跳过本次出发');
            } else if ((state && state.settlePending) === true || (state && state.trip && state.trip.settlePending) === true) {
                skip('settle-pending', '出发前复查发现游历结算待领取，先结算再出发');
            } else if (state) {
                await startTrip(automation, deps, state, {
                    summary, tlog, skip, run, pause,
                    refresh: async () => { state = await refresh(); return state; },
                    getState: () => state,
                });
            }
        }
    }

    tlog(`宠物旅行自动化本轮结束：领信 ${summary.letters}、结算 ${summary.settle}、战令 ${summary.pass}、购买 ${summary.bought}、出发 ${summary.trip}、换岗 ${summary.guard}、异常 ${summary.errors}`,
        summary.errors ? 'error' : 'ok', summary);
    return { skipped: false, ...summary };
}

// 出发这一步：按加点降序找狗 → 选高等级食物（缺货则按货币开关买）→ 选有库存的玩具 → PlaceItem → 换另一只狗看护。
async function startTrip(automation, deps, initialState, ctx) {
    const { summary, tlog, skip, run, pause, refresh, getState } = ctx;
    let state = initialState;
    let didWithdraw = false;

    // 最高加点的狗正在守护时先收回（要的是让高加点狗去旅行，而不是让它一直看家）。
    let ranked = rankTravelDogs(state && state.dogs);
    const top = ranked[0];
    if (automation.travel_auto_guard_swap === true && top && top.guarding === true) {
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
        ranked = rankTravelDogs(state && state.dogs);
    }

    const dog = ranked.find((row) => canTravel(row));
    if (!dog) {
        const resting = rankTravelDogs(state && state.dogs).filter((row) => row && (row.resting === true || number(row.restRemainingSec) > 0));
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
        if (automation.travel_auto_buy_food !== true || !food.shop || !food.shop.goodsId) {
            skip('no-food', '高等级食物库存为 0 且不允许自动购买，跳过出发');
            return;
        }
        const bought = await run(`购买「${food.name || food.id}」`, 'buy-food', () => deps.buyTravelFood(food.shop.goodsId, 1));
        if (!bought) return;
        summary.bought++;
        tlog(`已购买「${food.name || food.id}」×1（${food.currency || (food.shop && food.shop.currency_id) || ''} ${number(food.price)}）`, 'success', { action: 'buy-food', goodsId: food.shop.goodsId });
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
        ranked = rankTravelDogs(state && state.dogs);
        if (!ranked.some((row) => String(row.id) === String(dog.id) && canTravel(row))) {
            skip('dog-state-changed', '购买后宠物犬状态变化，本轮不出发，下一轮重新选狗');
            return;
        }
    }

    const toy = pickTravelToy(state);
    const trip = await run('自动出发', 'place-item', () => deps.placeTravelItem({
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

    return createTravelService({
        client,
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
        if (ctx && typeof ctx.log === 'function') ctx.log(tag, msg, meta);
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
            buyTravelFood: (goodsId, count) => svc.buyTravelFood(goodsId, count),
            placeTravelItem: (input) => svc.placeTravelItem(input),
            withdrawTravelDog: () => svc.withdrawTravelDog(),
            deployTravelDog: (dogId) => svc.deployTravelDog(dogId),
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
    runTravelAutomation,
    startTrip,
    isTravelAutomationEnabled,
    isActivityActive,
    rankTravelDogs,
    canTravel,
    canGuard,
    pickTravelFood,
    pickTravelToy,
    isTraveling,
    TRAVEL_AUTOMATION_KEYS,
    TRAVEL_CHECK_INTERVAL_MS,
    TRAVEL_CHECK_PHASE_MS,
    TRAVEL_INITIAL_DELAY_MS,
    CURRENCY_SWITCH,
};
