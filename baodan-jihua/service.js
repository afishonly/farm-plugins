/**
 * 爆单计划活动插件 - 协议客户端 + 服务 + 自动化（worker 侧）。
 * ActivityService.List{game_scene_id:3} 回包含本活动（组 2026123000 /
 * 子活动 2026123001，body 字段 growth_fund=122）。字段名与判定对照木月
 * origin/main restaurant/model.ts mapBattlePassActivity / mapGrowthTier
 * 与 actions.ts claimBattlePassAll：cmd76 growth_fund_claim{tier_id}
 * 逐档领。只领免费档：freeCanClaim 要求 canClaim（claimable，或
 * state=2 且 reached；reached 含木月的 state=2 且 free/paid 均未领
 * 回退判定）且 free_reward 非空、free_claimed 为假——免费已领、只剩
 * 进阶可领的档绝不发领取；绝不发 cmd75 解锁进阶（不买付费）。
 * cmd101 每日任务积分保留（HAR 实证 field202{inner{id:1,count:3}}）。
 */
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const GROUP_ID = 2026123000;
const CHILD_ID = 2026123001;
const BODY_FIELD = 'growth_fund';
const WINDOW_START = 1798387200;
const WINDOW_END = 1799596799;
const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const INITIAL_DELAY_MS = 200_000;

function num(v) { const n = Number(v && typeof v.toNumber === 'function' ? v.toNumber() : v); return Number.isFinite(n) ? n : 0; }
function toPlain(value) {
    if (value == null || Buffer.isBuffer(value)) return value;
    if (value instanceof Uint8Array) return Buffer.from(value);
    if (typeof value === 'object' && typeof value.toNumber === 'function') return num(value);
    if (Array.isArray(value)) return value.map(toPlain);
    if (typeof value === 'object') { const out = {}; for (const k of Object.keys(value)) out[k] = toPlain(value[k]); return out; }
    return value;
}
let cachedRoot = null;
function loadRoot(protoDir) {
    if (cachedRoot) return cachedRoot;
    const protobuf = require('protobufjs');
    const root = new protobuf.Root();
    root.loadSync([path.join(protoDir, 'activity.proto')], { keepCase: true });
    root.resolveAll(); cachedRoot = root; return root;
}
function defaultSendMsg() {
    try { const n = require('../../src/utils/network'); if (n && n.sendMsgAsync) return n.sendMsgAsync; } catch {}
    return null;
}
function itemText(item) { return item && item.id ? `${item.id}×${item.count || 1}` : ''; }
function itemsText(items) { return (Array.isArray(items) ? items : [items]).map(itemText).filter(Boolean).join('、'); }

function createClient(options = {}) {
    const root = loadRoot(options.protoDir || path.join(__dirname, 'proto'));
    const sendMsg = options.sendMsg || defaultSendMsg();
    const lookup = (n) => root.lookupType(n);
    async function call(method, reqName, payload, replyName) {
        if (!sendMsg) throw new Error('爆单计划插件未接通宿主连接');
        const req = lookup(reqName);
        const body = Buffer.from(req.encode(req.create(payload)).finish());
        const { body: replyBody } = await sendMsg('gamepb.activitypb.ActivityService', method, body, 20000);
        if (!replyBody || !replyBody.length) return {};
        return toPlain(lookup(replyName).decode(replyBody));
    }
    return {
        list: () => call('List', 'gamepb.activitypb.ActivityListRequest', { game_scene_id: 3 }, 'gamepb.activitypb.ActivityListReply'),
        operate: (operateType, params) => call('Operate', 'gamepb.activitypb.RestaurantActivityOperateRequest',
            { activity_id: CHILD_ID, operate_type: operateType, ...params }, 'gamepb.activitypb.ActivityOperateReply'),
    };
}

function activityIdOf(node) { return num(node && node.activity && node.activity.activity_id); }
function findChild(reply) {
    let groupFallback = null;
    const walk = (nodes) => {
        for (const node of nodes || []) {
            if (!node) continue;
            if (activityIdOf(node) === CHILD_ID) return node;
            if (activityIdOf(node) === GROUP_ID && !groupFallback) {
                groupFallback = (node.children || [])[0] || null;
            }
            const hit = walk(node.children);
            if (hit) return hit;
        }
        return null;
    };
    return walk(reply && reply.activities) || groupFallback;
}
function childFromOperateReply(reply) {
    if (!reply || !reply.data) return null;
    if (activityIdOf(reply.data) === CHILD_ID) return reply.data;
    return findChild({ activities: [reply.data] });
}
function bodyOf(node) { return (node && node[BODY_FIELD]) || null; }

function mapTier(t) {
    const state = num(t.state);
    const freeClaimed = !!t.free_claimed;
    const paidClaimed = !!t.paid_claimed;
    const reached = !!t.reached || (state === 2 && !freeClaimed && !paidClaimed);
    const canClaim = !!t.claimable || (state === 2 && reached);
    const freeReward = itemsText(t.free_reward);
    const conditions = (t.conditions || []).map(c => ({
        type: c.type || '', current: num(c.current_value),
        target: num(c.target_value), reached: !!c.reached,
    }));
    return {
        id: num(t.tier_id), tierId: num(t.tier_id), groupId: num(t.group_id),
        state, status: state, reached, claimable: !!t.claimable, canClaim,
        freeClaimed, paidClaimed,
        freeReward, paidReward: itemsText(t.reward), reward: freeReward,
        // 只领免费档的最终判定（见文件头）：免费已领的档即使进阶可领也不领。
        freeCanClaim: canClaim && !freeClaimed && !!(t.free_reward || []).length,
        threshold: conditions.length ? conditions[0].target : 0,
        conditions,
    };
}

function project(child) {
    const body = bodyOf(child) || {};
    const groups = (body.groups || []).map(g => ({
        groupId: num(g.group_id), unlocked: !!g.unlocked, level: num(g.level),
        hasClaimable: !!g.has_claimable_reward,
    }));
    // 木月口径：顶层 tiers 非空用顶层，否则摊平 groups[].tiers。
    const rawTiers = (body.tiers || []).length
        ? body.tiers
        : (body.groups || []).flatMap(g => g.tiers || []);
    const tiers = rawTiers.map(mapTier)
        .sort((a, b) => a.groupId - b.groupId || a.tierId - b.tierId);
    const claimableTierIds = Array.from(new Set(
        tiers.filter(t => t.freeCanClaim).map(t => t.tierId)));
    return {
        available: true, name: '爆单计划', groupId: GROUP_ID, childId: CHILD_ID,
        points: num(body.score), score: num(body.score), level: num(body.level),
        unlocked: !!body.unlocked, passType: num(body.pass_type),
        scoreItemId: num(body.score_item_id), groups, tiers, claimableTierIds,
        claimableFree: claimableTierIds.length,
        endTime: num(child.activity && child.activity.end_time),
    };
}


function createService(options = {}) {
    const client = options.client || createClient(options);
    const log = options.log || (() => {});
    async function getState() {
        const child = findChild(await client.list());
        if (!child) return { available: false, name: '爆单计划', groupId: GROUP_ID, childId: CHILD_ID };
        return project(child);
    }

    async function runTick(automation) {
        const actions = [];
        if (automation && automation.baodan_jihua_auto_claim === false) return { actions };
        let state = await getState();
        if (!state.available) return { actions };
        // 每日任务积分：HAR 实证 cmd101 后积分与可领档位更新；无可领时
        // 服务端可能报错，失败不阻断免费档领取。成功但回包无 data 时
        // 重新 List，避免新达成的免费档等到下一轮。
        try {
            const reply = await client.operate(101, { pass_daily_claim: { inner: { id: 1, count: 3 } } });
            const child = childFromOperateReply(reply);
            if (child) {
                const next = project(child);
                if (next.points > state.points) actions.push(`爆单计划领取每日任务积分 ${state.points}→${next.points}`);
                state = next;
            } else {
                const fresh = await getState();
                if (fresh.available) {
                    if (fresh.points > state.points) actions.push(`爆单计划领取每日任务积分 ${state.points}→${fresh.points}`);
                    state = fresh;
                }
            }
        } catch (e) { log(`爆单计划每日积分领取未执行：${e.message || e}`); }
        // 逐档领免费档（对照木月 claimBattlePassAll，判定收紧为
        // freeCanClaim）；单档失败不阻断其余，全部失败且无其它动作才抛错。
        let claimed = 0;
        let lastError = null;
        let lastChild = null;
        for (const tierId of state.claimableTierIds) {
            try {
                const reply = await client.operate(76, { growth_fund_claim: { tier_id: tierId } });
                const rewards = itemsText((reply.growth_fund_claim || {}).awards);
                actions.push(`爆单计划领取免费档 ${tierId} 级奖励${rewards ? ' ' + rewards : ''}`);
                claimed += 1;
                lastChild = childFromOperateReply(reply) || lastChild;
            } catch (e) {
                lastError = e;
                log(`爆单计划免费档 ${tierId} 级领取失败：${e.message || e}`);
            }
        }
        if (!claimed && !actions.length && lastError) throw lastError;
        if (lastChild) state = project(lastChild);
        if (actions.length) log(actions.join('；'));
        return { actions, state };
    }

    return { getState, runTick, client };
}

function createAutomation(ctx) {
    const getAutomation = typeof ctx.getAutomation === 'function' ? ctx.getAutomation : () => ({});
    const log = (msg) => { if (ctx && ctx.log) ctx.log('baodan-jihua', msg); };
    let service = null;
    const getService = () => service || (service = createService({ log }));
    async function tick() {
        if (!ctx || typeof ctx.isReady !== 'function' || !ctx.isReady()) return;
        const now = Math.floor(Date.now() / 1000);
        if (now < WINDOW_START || now > WINDOW_END) return;
        try { await getService().runTick(getAutomation() || {}); }
        catch (e) { log(`爆单计划自动化失败：${e.message || e}`); }
    }
    const api = {
        baodanJihuaGetState: () => getService().getState(),
        baodanJihuaRunTick: () => getService().runTick(getAutomation() || {}),
    };
    return {
        automation: {
            start() {
                if (!ctx.scheduler || ctx.scheduler.has('baodan-jihua_interval')) return;
                ctx.scheduler.setTimeoutTask('baodan-jihua_initial', INITIAL_DELAY_MS, () => { void tick(); });
                ctx.scheduler.setIntervalTask('baodan-jihua_interval', CHECK_INTERVAL_MS, () => { void tick(); });
            },
            stop() { if (ctx.scheduler) { ctx.scheduler.clear('baodan-jihua_initial'); ctx.scheduler.clear('baodan-jihua_interval'); } },
            getAutomation, api,
        },
        api,
        dispose() { this.automation.stop(); },
    };
}
module.exports = { createClient, createService, createAutomation, findChild, project, GROUP_ID, CHILD_ID };
