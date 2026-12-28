'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createService, project, GROUP_ID, CHILD_ID } = require('../service');

function child(tasks, milestones, score) {
    return { info: { id: CHILD_ID, end_time: 4102329599 }, handbook: { tasks, milestones, score } };
}
test('project 统计可领任务与里程碑', () => {
    const state = project(child(
        [{ id: 1, desc: '摆桌椅', progress: 4, target: 4, status: 2, reward: { id: 390001, count: 20 } },
         { id: 2, desc: '掌握菜谱', progress: 2, target: 2, status: 3, reward: { id: 6020, count: 2 } }],
        [{ id: 1, threshold: 30, status: 2, reward: { id: 401013, count: 1 } }], 30));
    assert.equal(state.claimableTasks, 1);
    assert.equal(state.claimableMilestones, 1);
    assert.equal(state.tasks[0].reward, '390001×20');
});
test('runTick cmd82 逐个领任务、cmd83 领里程碑', async () => {
    const calls = [];
    let claimed = false;
    const client = {
        list: async () => ({ groups: [{ info: { id: GROUP_ID }, children: [child(
            [{ id: 1, progress: 4, target: 4, status: claimed ? 3 : 2, reward: { id: 390001, count: 20 } }],
            [{ id: 1, threshold: 30, status: 2, reward: { id: 401013, count: 1 } }], 30)] }] }),
        operate: async (cmd, params) => {
            calls.push([cmd, params]);
            if (cmd === 82) {
                claimed = true;
                return { node: child([{ id: 1, progress: 4, target: 4, status: 3 }], [{ id: 1, threshold: 30, status: 2 }], 40),
                    task_claim_result: { rewards: [{ id: 390001, count: 20 }] } };
            }
            return {};
        },
    };
    const service = createService({ client });
    const result = await service.runTick({});
    assert.deepEqual(calls[0], [82, { task_claim: { id: 0 } }]);
    assert.deepEqual(calls[1], [83, { tier_claim: { id: 1 } }]);
    assert.equal(result.actions.length, 2);
});
test('开关关时不领取', async () => {
    const service = createService({ client: { list: async () => { throw new Error('不应调用'); } } });
    assert.deepEqual((await service.runTick({ kaiye_daji_auto_claim: false })).actions, []);
});
