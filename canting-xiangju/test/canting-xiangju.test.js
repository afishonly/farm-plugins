'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createService, project, CHILD_ID } = require('../service');

test('project 展示邀新档位', () => {
    const state = project({ info: { id: CHILD_ID, end_time: 1798991999 },
        invite: { tiers: [{ id: 100, threshold: 1, reward: { id: 101665, count: 1 } }], milestones: [] } });
    assert.equal(state.tiers[0].reward, '101665×1');
    assert.match(state.note, /不自动邀请/);
});
test('runTick 不发任何 Operate（不邀请、不领取）', async () => {
    const client = {
        list: async () => ({ groups: [{ info: { id: 2026122900 }, children: [
            { info: { id: CHILD_ID }, invite: { tiers: [], milestones: [] } }] }] }),
        operate: async () => { throw new Error('不应调用 Operate'); },
    };
    const result = await createService({ client }).runTick({});
    assert.deepEqual(result.actions, []);
});
