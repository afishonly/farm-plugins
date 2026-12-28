'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createService, project, GROUP_ID, CHILD_ID } = require('../service');

function child(points, freeStatus, paidStatus) {
    return { info: { id: CHILD_ID, end_time: 1799596799 }, battle_pass: {
        points, level: 3,
        tracks: [
            { id: 1, tiers: [{ id: 1, condition: {}, status: freeStatus, reward: { id: 1036, count: 50 } }] },
            { id: 2, tiers: [{ id: 1, condition: {}, status: paidStatus, reward: { id: 101673, count: 1 } }] },
        ],
        daily_tasks: [{ id: 1 }, { id: 2 }],
    } };
}
test('project 只统计免费轨可领', () => {
    const state = project(child(600, 2, 2));
    assert.equal(state.claimableFree, 1);
    assert.equal(state.points, 600);
});
test('runTick 先 cmd101 领积分再 cmd76 领免费档，不碰付费轨', async () => {
    const calls = [];
    const client = {
        list: async () => ({ groups: [{ info: { id: GROUP_ID }, children: [child(0, 2, 2)] }] }),
        operate: async (cmd, params) => {
            calls.push([cmd, params]);
            if (cmd === 101) return { node: child(600, 2, 2) };
            return { node: child(600, 3, 2), pass_claim_result: { rewards: [{ id: 1036, count: 50 }] } };
        },
    };
    const result = await createService({ client }).runTick({});
    assert.deepEqual(calls[0], [101, { pass_daily_claim: { inner: { id: 1, count: 3 } } }]);
    assert.deepEqual(calls[1], [76, { pass_claim: { id: 0 } }]);
    assert.equal(result.state.tracks[1].tiers[0].status, 2);
});
test('开关关时不领取', async () => {
    const service = createService({ client: { list: async () => { throw new Error('不应调用'); } } });
    assert.deepEqual((await service.runTick({ baodan_jihua_auto_claim: false })).actions, []);
});
