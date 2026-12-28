'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createService, findChild, project, GROUP_ID, CHILD_ID } = require('../service');

function child(tasks, tiers, tierPoints) {
    return { activity: { activity_id: CHILD_ID, end_time: 4102329599 },
        task: { tasks, tiers, tier_points: tierPoints } };
}
const listOf = (c) => ({ activities: [{ activity: { activity_id: GROUP_ID }, children: [c] }] });

test('project 按木月 mapOpeningActivity 判定 canClaim（status=2）', () => {
    const state = project(child(
        [{ task_id: 1002, desc: '掌握菜谱', progress: 2, target: 2, status: 3, unlock_day: 1, reward: [{ id: 6020, count: 2 }] },
         { task_id: 1001, desc: '摆桌椅', progress: 4, target: 4, status: 2, unlock_day: 1, reward: [{ id: 390001, count: 20 }, { id: 1036, count: 10 }] },
         { task_id: 1003, desc: '明天解锁', progress: 0, target: 1, status: 4, unlock_day: 2, reward: [] }],
        [{ tier_id: 1, threshold: 30, status: 2, reward: [{ id: 401013, count: 1 }] },
         { tier_id: 2, threshold: 60, status: 1, reward: [{ id: 401014, count: 1 }] }], 30));
    assert.equal(state.claimableTasks, 1);
    assert.equal(state.claimableMilestones, 1);
    assert.equal(state.score, 30);
    assert.equal(state.tierPoints, 30);
    assert.equal(state.tasks[0].taskId, 1001); // 按 unlock_day/task_id 排序
    assert.equal(state.tasks[0].reward, '390001×20、1036×10'); // reward 为 repeated
    assert.equal(state.tasks[2].locked, true);
    assert.equal(state.milestones[1].locked, true);
});

test('runTick cmd82 逐个 task_claim{task_id}、cmd83 逐档 task_tier_claim{tier_id}', async () => {
    const calls = [];
    const before = child(
        [{ task_id: 1001, desc: '摆桌椅', progress: 4, target: 4, status: 2, unlock_day: 1, reward: [{ id: 390001, count: 20 }] },
         { task_id: 1002, desc: '掌握菜谱', progress: 2, target: 2, status: 2, unlock_day: 1, reward: [{ id: 6020, count: 2 }] }],
        // 里程碑领取前 status=1，任务领完 tier_points 涨后回包里变 2
        [{ tier_id: 1, threshold: 30, status: 1, reward: [{ id: 401013, count: 1 }] }], 20);
    const afterTasks = child(
        [{ task_id: 1001, status: 3 }, { task_id: 1002, status: 3 }],
        [{ tier_id: 1, threshold: 30, status: 2, reward: [{ id: 401013, count: 1 }] }], 40);
    const client = {
        list: async () => listOf(before),
        operate: async (cmd, params) => {
            calls.push([cmd, params]);
            if (cmd === 82) return { data: afterTasks, task_claim: { claimed_task_ids: [params.task_claim.task_id], awards: [{ id: 390001, count: 20 }] } };
            return { data: afterTasks, task_tier_claim: { claimed_tier_ids: [1], awards: [{ id: 401013, count: 1 }] } };
        },
    };
    const result = await createService({ client }).runTick({});
    assert.deepEqual(calls, [
        [82, { task_claim: { task_id: 1001 } }],
        [82, { task_claim: { task_id: 1002 } }],
        [83, { task_tier_claim: { tier_id: 1 } }],
    ]);
    assert.equal(result.actions.length, 3);
});

test('runTick 单个任务失败不阻断其余，全部失败抛错', async () => {
    const c = child(
        [{ task_id: 1001, status: 2, unlock_day: 1 }, { task_id: 1002, status: 2, unlock_day: 1 }], [], 0);
    const calls = [];
    const client = {
        list: async () => listOf(c),
        operate: async (cmd, params) => {
            calls.push(params.task_claim.task_id);
            if (params.task_claim.task_id === 1001) throw new Error('boom');
            return { task_claim: { awards: [] } };
        },
    };
    const result = await createService({ client }).runTick({});
    assert.deepEqual(calls, [1001, 1002]);
    assert.equal(result.actions.length, 1);
    const failAll = { list: async () => listOf(c), operate: async () => { throw new Error('down'); } };
    await assert.rejects(() => createService({ client: failAll }).runTick({}), /down/);
});

test('开关关时不领取', async () => {
    const service = createService({ client: { list: async () => { throw new Error('不应调用'); } } });
    assert.deepEqual((await service.runTick({ kaiye_daji_auto_claim: false })).actions, []);
});

test('proto 官方字段名编解码（task=124 / task_claim=182 / task_tier_claim=183）', () => {
    const protobuf = require('protobufjs');
    const root = new protobuf.Root();
    root.loadSync([path.join(__dirname, '..', 'proto', 'activity.proto')], { keepCase: true });
    root.resolveAll();
    const Req = root.lookupType('gamepb.activitypb.RestaurantActivityOperateRequest');
    const req = Req.decode(Req.encode(Req.create({
        activity_id: CHILD_ID, operate_type: 82, task_claim: { task_id: 1001 },
    })).finish());
    assert.equal(Number(req.activity_id), CHILD_ID);
    assert.equal(Number(req.task_claim.task_id), 1001);
    const Reply = root.lookupType('gamepb.activitypb.ActivityListReply');
    const reply = Reply.decode(Reply.encode(Reply.create({
        activities: [{ activity: { activity_id: GROUP_ID }, children: [{
            activity: { activity_id: CHILD_ID, end_time: 4102329599 },
            task: { tier_points: 30,
                tasks: [{ task_id: 1001, progress: 4, target: 4, status: 2, desc: '摆桌椅', unlock_day: 1, reward: [{ id: 1036, count: 10 }] }],
                tiers: [{ tier_id: 1, threshold: 30, status: 2, reward: [{ id: 401013, count: 1 }] }] },
        }] }],
    })).finish());
    const plain = JSON.parse(JSON.stringify(reply));
    const found = findChild(plain);
    assert.ok(found && found.task);
    const state = project(found);
    assert.equal(state.claimableTasks, 1);
    assert.equal(state.claimableMilestones, 1);
});
