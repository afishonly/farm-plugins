'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createService, findChild, project, GROUP_ID, CHILD_ID } = require('../service');

function tier(over) {
    return { tier_id: 1, group_id: 1, state: 2, reached: true, claimable: true,
        free_reward: [{ id: 1036, count: 50 }], reward: [{ id: 101673, count: 1 }],
        free_claimed: false, paid_claimed: false,
        conditions: [{ type: 'score', current_value: 600, target_value: 600, reached: true }],
        ...over };
}
function child(score, tiers, over) {
    return { activity: { activity_id: CHILD_ID, end_time: 1799596799 },
        growth_fund: { unlocked: false, score, level: 3, tiers, ...(over || {}) } };
}
const listOf = (c) => ({ activities: [{ activity: { activity_id: GROUP_ID }, children: [c] }] });

test('project 只把免费档未领且可领的档计入 claimableTierIds', () => {
    const state = project(child(600, [
        tier({ tier_id: 1 }),                                            // 免费可领
        tier({ tier_id: 2, free_claimed: true }),                       // 免费已领、只剩进阶 → 不领
        tier({ tier_id: 3, state: 1, reached: false, claimable: false }), // 未达成
        tier({ tier_id: 4, free_reward: [] }),                          // 无免费奖励 → 不领
        tier({ tier_id: 5, claimable: false, reached: false }),         // state=2 回退判定 reached
    ]));
    assert.deepEqual(state.claimableTierIds, [1, 5]);
    assert.equal(state.claimableFree, 2);
    assert.equal(state.points, 600);
    assert.equal(state.level, 3);
    assert.equal(state.tiers[0].threshold, 600);
    assert.equal(state.tiers[0].freeReward, '1036×50');
    assert.equal(state.tiers[1].canClaim, true);      // 木月 canClaim 含进阶
    assert.equal(state.tiers[1].freeCanClaim, false); // 但免费判定收紧
});

test('project 顶层 tiers 为空时摊平 groups[].tiers（木月口径）', () => {
    const state = project(child(600, [], {
        groups: [{ group_id: 1, unlocked: true, level: 3, has_claimable_reward: true, tiers: [tier({})] }],
    }));
    assert.deepEqual(state.claimableTierIds, [1]);
    assert.equal(state.groups[0].hasClaimable, true);
});

test('runTick 先 cmd101 领积分再 cmd76 逐档 growth_fund_claim{tier_id}，不碰付费', async () => {
    const calls = [];
    const before = child(0, [tier({ tier_id: 1, state: 1, reached: false, claimable: false }),
                             tier({ tier_id: 2, free_claimed: true })]);
    const afterDaily = child(600, [tier({ tier_id: 1 }), tier({ tier_id: 2, free_claimed: true })]);
    const client = {
        list: async () => listOf(before),
        operate: async (cmd, params) => {
            calls.push([cmd, params]);
            if (cmd === 101) return { data: afterDaily };
            return { data: child(600, [tier({ tier_id: 1, free_claimed: true, state: 3 }),
                                       tier({ tier_id: 2, free_claimed: true })]),
                     growth_fund_claim: { claimed_tier_ids: [params.growth_fund_claim.tier_id], awards: [{ id: 1036, count: 50 }] } };
        },
    };
    const result = await createService({ client }).runTick({});
    assert.deepEqual(calls, [
        [101, { pass_daily_claim: { inner: { id: 1, count: 3 } } }],
        [76, { growth_fund_claim: { tier_id: 1 } }],
    ]);
    assert.equal(result.actions.length, 2);
    assert.equal(result.state.claimableFree, 0);
});

test('runTick cmd101 失败不阻断免费档；单档失败不阻断其余档', async () => {
    const c = child(600, [tier({ tier_id: 1 }), tier({ tier_id: 2 })]);
    const calls = [];
    const client = {
        list: async () => listOf(c),
        operate: async (cmd, params) => {
            calls.push(cmd);
            if (cmd === 101) throw new Error('今日已领');
            if (params.growth_fund_claim.tier_id === 1) throw new Error('boom');
            return { growth_fund_claim: { awards: [{ id: 1036, count: 50 }] } };
        },
    };
    const result = await createService({ client }).runTick({});
    assert.deepEqual(calls, [101, 76, 76]);
    assert.equal(result.actions.length, 1);
});

test('开关关时不领取', async () => {
    const service = createService({ client: { list: async () => { throw new Error('不应调用'); } } });
    assert.deepEqual((await service.runTick({ baodan_jihua_auto_claim: false })).actions, []);
});

test('proto 官方字段名编解码（growth_fund=122 / growth_fund_claim=200 / cmd101 field202）', () => {
    const protobuf = require('protobufjs');
    const root = new protobuf.Root();
    root.loadSync([path.join(__dirname, '..', 'proto', 'activity.proto')], { keepCase: true });
    root.resolveAll();
    const Req = root.lookupType('gamepb.activitypb.RestaurantActivityOperateRequest');
    const req = Req.decode(Req.encode(Req.create({
        activity_id: CHILD_ID, operate_type: 76, growth_fund_claim: { tier_id: 4 },
    })).finish());
    assert.equal(Number(req.growth_fund_claim.tier_id), 4);
    const daily = Req.decode(Req.encode(Req.create({
        activity_id: CHILD_ID, operate_type: 101, pass_daily_claim: { inner: { id: 1, count: 3 } },
    })).finish());
    assert.equal(Number(daily.pass_daily_claim.inner.count), 3);
    const Reply = root.lookupType('gamepb.activitypb.ActivityListReply');
    const reply = Reply.decode(Reply.encode(Reply.create({
        activities: [{ activity: { activity_id: GROUP_ID }, children: [{
            activity: { activity_id: CHILD_ID, end_time: 1799596799 },
            growth_fund: { unlocked: false, score: 600, level: 3, tiers: [{
                tier_id: 1, group_id: 1, state: 2, reached: true, claimable: true,
                free_reward: [{ id: 1036, count: 50 }], reward: [{ id: 101673, count: 1 }],
                conditions: [{ type: 'score', current_value: 600, target_value: 600, reached: true }],
            }] },
        }] }],
    })).finish());
    const plain = JSON.parse(JSON.stringify(reply));
    const state = project(findChild(plain));
    assert.equal(state.points, 600);
    assert.equal(state.level, 3);
    assert.deepEqual(state.claimableTierIds, [1]);
});
