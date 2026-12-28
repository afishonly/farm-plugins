/**
 * 开业大吉活动插件 - 协议客户端 + 服务 + 自动化（worker 侧）。
 * ActivityService.List{game_scene_id:3} 回包含本活动（组 2026122800 /
 * 子活动 2026122801，body 字段 task=124）。字段名与逐档领取对照木月
 * origin/main restaurant/actions.ts claimOpeningAll 与 model.ts
 * mapOpeningActivity：任务 status 2 可领 / 3 已领 / 4 未解锁，里程碑
 * status 2 可领 / 3 已领 / 1 未达成；cmd82 task_claim{task_id} 逐个任务
 * 领、cmd83 task_tier_claim{tier_id} 逐档里程碑领。任务领完后 tier_points
 * 变化可能新解锁里程碑，故领里程碑前用回包 data 或重新 List 刷新判定。
 */
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const GROUP_ID = 2026122800;
const CHILD_ID = 2026122801;
const BODY_FIELD = 'task';
const WINDOW_START = 1798423200;
const WINDOW_END = 4102329599;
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
        if (!sendMsg) throw new Error('开业大吉插件未接通宿主连接');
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

function project(child) {
    const body = bodyOf(child) || {};
    const tasks = (body.tasks || []).map(t => {
        const status = num(t.status);
        return {
            id: num(t.task_id), taskId: num(t.task_id), desc: t.desc || '',
            progress: num(t.progress), target: num(t.target), status,
            unlockDay: num(t.unlock_day), reward: itemsText(t.reward),
            canClaim: status === 2, claimed: status === 3, locked: status === 4,
        };
    }).sort((a, b) => a.unlockDay - b.unlockDay || a.taskId - b.taskId);
    const milestones = (body.tiers || []).map(t => {
        const status = num(t.status);
        return {
            id: num(t.tier_id), tierId: num(t.tier_id), threshold: num(t.threshold),
            status, reward: itemsText(t.reward),
            canClaim: status === 2, claimed: status === 3, locked: status === 1,
        };
    }).sort((a, b) => a.threshold - b.threshold || a.tierId - b.tierId);
    return {
        available: true, name: '开业大吉', groupId: GROUP_ID, childId: CHILD_ID,
        score: num(body.tier_points), tierPoints: num(body.tier_points), tasks, milestones,
        claimableTasks: tasks.filter(t => t.canClaim).length,
        claimableMilestones: milestones.filter(m => m.canClaim).length,
        endTime: num(child.activity && child.activity.end_time),
    };
}


function createService(options = {}) {
    const client = options.client || createClient(options);
    const log = options.log || (() => {});
    async function getState() {
        const child = findChild(await client.list());
        if (!child) return { available: false, name: '开业大吉', groupId: GROUP_ID, childId: CHILD_ID };
        return project(child);
    }

    async function runTick(automation) {
        const actions = [];
        if (automation && automation.kaiye_daji_auto_claim === false) return { actions };
        let state = await getState();
        if (!state.available) return { actions };
        let claimed = 0;
        let lastError = null;
        let lastChild = null;
        // 逐个任务领（对照木月 claimOpeningAll：单项失败不阻断其余，
        // 全部失败才抛错）。
        for (const task of state.tasks.filter(t => t.canClaim)) {
            try {
                const reply = await client.operate(82, { task_claim: { task_id: task.taskId } });
                const rewards = itemsText((reply.task_claim || {}).awards);
                actions.push(`开业大吉领取任务奖励${task.desc ? `「${task.desc}」` : ''}${rewards ? ' ' + rewards : ''}`);
                claimed += 1;
                lastChild = childFromOperateReply(reply) || lastChild;
            } catch (e) {
                lastError = e;
                log(`开业大吉任务 ${task.taskId} 领取失败：${e.message || e}`);
            }
        }
        // 任务奖励含 tier_points，里程碑可领状态可能刚变化：优先用回包
        // data 刷新，没有才重新 List。
        if (lastChild) state = project(lastChild);
        else if (claimed > 0) {
            try { const fresh = await getState(); if (fresh.available) state = fresh; } catch {}
        }
        for (const m of state.milestones.filter(x => x.canClaim)) {
            try {
                const reply = await client.operate(83, { task_tier_claim: { tier_id: m.tierId } });
                const rewards = itemsText((reply.task_tier_claim || {}).awards);
                actions.push(`开业大吉领取套装里程碑 ${m.threshold} 分档${rewards || m.reward ? ' ' + (rewards || m.reward) : ''}`);
                claimed += 1;
                lastChild = childFromOperateReply(reply) || lastChild;
            } catch (e) {
                lastError = e;
                log(`开业大吉里程碑 ${m.tierId} 领取失败：${e.message || e}`);
            }
        }
        if (!claimed && lastError) throw lastError;
        if (lastChild) state = project(lastChild);
        if (actions.length) log(actions.join('；'));
        return { actions, state };
    }

    return { getState, runTick, client };
}

function createAutomation(ctx) {
    const getAutomation = typeof ctx.getAutomation === 'function' ? ctx.getAutomation : () => ({});
    const log = (msg) => { if (ctx && ctx.log) ctx.log('kaiye-daji', msg); };
    let service = null;
    const getService = () => service || (service = createService({ log }));
    async function tick() {
        if (!ctx || typeof ctx.isReady !== 'function' || !ctx.isReady()) return;
        const now = Math.floor(Date.now() / 1000);
        if (now < WINDOW_START || now > WINDOW_END) return;
        try { await getService().runTick(getAutomation() || {}); }
        catch (e) { log(`开业大吉自动化失败：${e.message || e}`); }
    }
    const api = {
        kaiyeDajiGetState: () => getService().getState(),
        kaiyeDajiRunTick: () => getService().runTick(getAutomation() || {}),
    };
    return {
        automation: {
            start() {
                if (!ctx.scheduler || ctx.scheduler.has('kaiye-daji_interval')) return;
                ctx.scheduler.setTimeoutTask('kaiye-daji_initial', INITIAL_DELAY_MS, () => { void tick(); });
                ctx.scheduler.setIntervalTask('kaiye-daji_interval', CHECK_INTERVAL_MS, () => { void tick(); });
            },
            stop() { if (ctx.scheduler) { ctx.scheduler.clear('kaiye-daji_initial'); ctx.scheduler.clear('kaiye-daji_interval'); } },
            getAutomation, api,
        },
        api,
        dispose() { this.automation.stop(); },
    };
}
module.exports = { createClient, createService, createAutomation, findChild, project, GROUP_ID, CHILD_ID };
