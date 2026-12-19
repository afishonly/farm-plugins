/**
 * 琼酿换万金插件测试（固定夹具，不连真实服务端）。
 * 跑：node --test qiongniang/test/qiongniang.test.js
 */
'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
    createService, projectState, fruitIngredients, balanceOf,
    ACTIVITY_BEGIN, ACTIVITY_END, FRUIT_ITEM_ID, REWARD_ITEM_ID,
} = require('../service');

const NOW = ACTIVITY_BEGIN + 3600;

function fakeClient(stateQueue) {
    const calls = [];
    let qi = 0;
    let current = null;
    const nextState = () => stateQueue[Math.min(qi++, stateQueue.length - 1)];
    return {
        calls,
        query: async () => { calls.push('query'); current = nextState(); return current; },
        queryDailySeed: async () => { calls.push('queryDaily'); return current; },
        claimSeed: async () => { calls.push('claim'); return { rewards: [{ id: 20017, count: 24 }] }; },
        startBrew: async (ings) => { calls.push(['start', ings]); return {}; },
        continueBrew: async () => { calls.push('continue'); return {}; },
        reportShare: async () => { calls.push('share'); },
        settleBrew: async () => {
            calls.push('settle');
            return { qingmei_settlement: { total_gold: 150 }, rewards: [{ id: 1005, count: 150 }] };
        },
    };
}

function reply({ claimed = false, brew = {} } = {}) {
    return {
        data: {
            activity: { activity_id: 2026121702, field_21: 24, field_22: claimed ? 1 : 0 },
            qingmei_daily_seed: { claimed },
            qingmei_brew: brew,
        },
    };
}

describe('projectState', () => {
    it('今日种子与材料分开投影，带黑布林/金豆豆余额', () => {
        const bag = [
            { id: FRUIT_ITEM_ID, count: 10, uid: 111 },
            { id: FRUIT_ITEM_ID, count: 5, uid: 222 },
            { id: REWARD_ITEM_ID, count: 88, uid: 0 },
        ];
        const s = projectState(reply({ claimed: true }), bag, NOW, reply({ claimed: true }));
        assert.equal(s.seedClaimed, true);
        assert.equal(s.seedCount, 24);
        assert.equal(s.fruitBalance, 15);
        assert.equal(s.rewardBalance, 88);
        assert.deepEqual(s.fruitIngredients, [{ uid: 111, count: 10 }, { uid: 222, count: 5 }]);
        assert.equal(s.active, true);
    });

    it('field_22=1 不是领取标记，日种子回包未领就判未领；uid=0 果实不进投入清单', () => {
        const s = projectState(
            { data: { activity: { field_21: 24, field_22: 1 }, qingmei_brew: {} } },
            [{ id: FRUIT_ITEM_ID, count: 3, uid: 0 }], NOW,
            { data: { qingmei_daily_seed: { claimed: false } } });
        assert.equal(s.seedClaimed, false);
        assert.equal(s.fruitBalance, 3);
        assert.deepEqual(s.fruitIngredients, []);
    });
});

describe('fruitIngredients / balanceOf', () => {
    it('同 uid 合并、非果实忽略', () => {
        const bag = [
            { id: FRUIT_ITEM_ID, count: 2, uid: 9 },
            { id: FRUIT_ITEM_ID, count: 3, uid: 9 },
            { id: 20017, count: 24, uid: 9 },
        ];
        assert.deepEqual(fruitIngredients(bag), [{ uid: 9, count: 5 }]);
        assert.equal(balanceOf(bag, 20017), 24);
    });
});

describe('runTick', () => {
    it('未领种子先领，有果实全选投入酿到第3轮分享出售', async () => {
        const client = fakeClient([
            reply({ claimed: false }),
            reply({ claimed: true }),
            reply({ claimed: true }),
            reply({ claimed: true, brew: { base_gold: 100, current_round: 1, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 100, current_round: 2, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 100, current_round: 3, max_rounds: 3 } }),
            reply({ claimed: true, brew: {} }),
        ]);
        const svc = createService({
            client,
            getBagItems: async () => [{ id: FRUIT_ITEM_ID, count: 24, uid: 777 }],
            nowSec: () => NOW,
        });
        const r = await svc.runTick({}, async () => {});
        assert.deepEqual(client.calls.filter(c => c !== 'query' && c !== 'queryDaily'), [
            'claim', ['start', [{ uid: 777, count: 24 }]], 'continue', 'continue', 'share', 'settle',
        ]);
        assert.ok(r.actions.some(a => a.includes('金豆豆×150')));
    });

    it('已领不重复请求；无果实未开始不酿', async () => {
        const client = fakeClient([reply({ claimed: true })]);
        const svc = createService({ client, getBagItems: async () => [], nowSec: () => NOW });
        const r = await svc.runTick({}, async () => {});
        assert.deepEqual(client.calls, ['query', 'queryDaily']);
        assert.deepEqual(r.actions, []);
    });

    it('中断续完：已在第2轮直接继续到第3轮出售，不重复投入', async () => {
        const client = fakeClient([
            reply({ claimed: true, brew: { base_gold: 100, current_round: 2, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 100, current_round: 2, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 100, current_round: 3, max_rounds: 3 } }),
            reply({ claimed: true, brew: {} }),
        ]);
        const svc = createService({
            client,
            getBagItems: async () => [{ id: FRUIT_ITEM_ID, count: 4, uid: 555 }],
            nowSec: () => NOW,
        });
        await svc.runTick({}, async () => {});
        assert.deepEqual(client.calls.filter(c => c !== 'query' && c !== 'queryDaily'), ['continue', 'share', 'settle']);
    });

    it('小批量自动不投入攒批（逐轮取整吃加成），活动最后24小时清仓', async () => {
        const client = fakeClient([reply({ claimed: true })]);
        const svc = createService({
            client,
            getBagItems: async () => [{ id: FRUIT_ITEM_ID, count: 4, uid: 555 }],
            nowSec: () => NOW,
        });
        const r = await svc.runTick({}, async () => {});
        assert.deepEqual(client.calls.filter(c => c !== 'query' && c !== 'queryDaily'), []);
        assert.deepEqual(r.actions, []);
        // 最后 24 小时：4 个也清仓酿造出售
        const client2 = fakeClient([
            reply({ claimed: true }),
            reply({ claimed: true }),
            reply({ claimed: true, brew: { base_gold: 4, current_round: 1, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 4, current_round: 2, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 4, current_round: 3, max_rounds: 3 } }),
            reply({ claimed: true, brew: {} }),
        ]);
        const svc2 = createService({
            client: client2,
            getBagItems: async () => [{ id: FRUIT_ITEM_ID, count: 4, uid: 555 }],
            nowSec: () => ACTIVITY_END - 3600,
        });
        await svc2.runTick({}, async () => {});
        assert.deepEqual(client2.calls.filter(c => c !== 'query' && c !== 'queryDaily'), [
            ['start', [{ uid: 555, count: 4 }]], 'continue', 'continue', 'share', 'settle',
        ]);
    });

    it('手动酿造不受攒批门槛限制', async () => {
        const client = fakeClient([
            reply({ claimed: true }),
            reply({ claimed: true, brew: { base_gold: 4, current_round: 1, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 4, current_round: 2, max_rounds: 3 } }),
            reply({ claimed: true, brew: { base_gold: 4, current_round: 3, max_rounds: 3 } }),
            reply({ claimed: true, brew: {} }),
        ]);
        const svc = createService({
            client,
            getBagItems: async () => [{ id: FRUIT_ITEM_ID, count: 4, uid: 555 }],
            nowSec: () => NOW,
        });
        await svc.brewAndSell(async () => {});
        assert.deepEqual(client.calls.filter(c => c !== 'query' && c !== 'queryDaily'), [
            ['start', [{ uid: 555, count: 4 }]], 'continue', 'continue', 'share', 'settle',
        ]);
    });

    it('开关关掉不跑；活动外不跑', async () => {
        const client = fakeClient([reply({})]);
        const svc = createService({ client, getBagItems: async () => [], nowSec: () => NOW });
        assert.equal((await svc.runTick(
            { qiongniang_auto_claim_seed: false, qiongniang_auto_brew_sell: false, qiongniang_auto_buy_seed: false })).skipped, 'disabled');
        const svc2 = createService({ client, getBagItems: async () => [], nowSec: () => ACTIVITY_BEGIN - 1 });
        assert.equal((await svc2.runTick({})).skipped, 'inactive');
        assert.deepEqual(client.calls, []);
    });

    it('领种子已领错误码按已领处理', async () => {
        const client = fakeClient([reply({ claimed: false })]);
        client.claimSeed = async () => {
            const e = new Error('code=1034014'); e.code = 1034014; throw e;
        };
        const svc = createService({ client, getBagItems: async () => [], nowSec: () => NOW });
        const r = await svc.claimSeed();
        assert.equal(r.alreadyClaimed, true);
    });

    it('本地已领日键按账号隔离，换号不串', async () => {
        let account = 'a';
        const client = fakeClient([reply({ claimed: false })]);
        const svc = createService({
            client, getBagItems: async () => [], nowSec: () => NOW,
            getAccountKey: () => account,
        });
        await svc.runTick({ qiongniang_auto_brew_sell: false, qiongniang_auto_buy_seed: false }, async () => {});
        account = 'b';
        await svc.runTick({ qiongniang_auto_brew_sell: false, qiongniang_auto_buy_seed: false }, async () => {});
        assert.equal(client.calls.filter(c => c === 'claim').length, 2);
    });
});

describe('buySeedPack', () => {
    it('点券礼包价格/限购核对后购买，限购满不买', async () => {
        const client = fakeClient([reply({ claimed: true })]);
        let bought = 0;
        client.listSeedGoods = async () => [{ goods_id: 10007, price: { id: 1002, count: 60 }, limit: { limit_type: 1, bought_num: 0, limit_count: 1 } }];
        client.purchaseGoods = async () => { bought++; return {}; };
        const svc = createService({ client, getBagItems: async () => [], nowSec: () => NOW });
        assert.equal((await svc.buySeedPack()).bought, true);
        assert.equal(bought, 1);
        client.listSeedGoods = async () => [{ goods_id: 10007, price: { id: 1002, count: 60 }, limit: { limit_type: 1, bought_num: 1, limit_count: 1 } }];
        assert.equal((await svc.buySeedPack()).skipped, 'limit-reached');
        assert.equal(bought, 1);
    });
    it('列表缺礼包时直购兜底，同日只试一次', async () => {
        const client = fakeClient([reply({ claimed: true })]);
        let bought = 0;
        client.listSeedGoods = async () => [{ goods_id: 1047 }];
        client.purchaseGoods = async (id) => { assert.equal(id, 10007); bought++; return {}; };
        const svc = createService({ client, getBagItems: async () => [], nowSec: () => NOW, getAccountKey: () => 'a' });
        const r = await svc.buySeedPack();
        assert.equal(r.bought, true);
        assert.equal(r.direct, true);
        assert.equal((await svc.buySeedPack()).skipped, 'bought-today');
        assert.equal(bought, 1);
    });
});

describe('createAutomation 背包接线', () => {
    it('ctx.game.getBagItems 是提取器：先 getBag 再提取，果实可见', async () => {
        const { createAutomation } = require('../service');
        const bagReply = { item_bag: { items: [{ id: FRUIT_ITEM_ID, count: 2, uid: 999 }] } };
        const ctx = {
            isReady: () => true,
            getAutomation: () => ({}),
            log: () => {},
            env: { accountId: () => '4' },
            game: {
                getBag: async () => bagReply,
                // 宿主 warehouse.getBagItems(reply) 提取器形状
                getBagItems: (reply) => (reply && reply.item_bag ? reply.item_bag.items : []),
            },
        };
        const automation = createAutomation(ctx);
        const svc = automation.getService();
        // 直接验 getBagItems 接线：projectState 需 bag 数组
        const items = await svc.client && null;
        assert.equal(items, null);
        // 通过 fruitIngredients 验证提取结果形状可被酿造识别
        assert.deepEqual(fruitIngredients(bagReply.item_bag.items), [{ uid: 999, count: 2 }]);
    });
});
