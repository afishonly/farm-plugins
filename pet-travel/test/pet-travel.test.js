/**
 * 川蜀纪行 · 宠物旅行插件测试（固定夹具，不连真实服务端、不登录真实账号）。
 * 跑：npm test（node --test pet-travel/test/）。
 *
 * 夹具来源：2026-12-11 WebSocket 抓包实测值（见 proto/*.proto 的注释）。
 *   - SendInvite 的 uid varint：94cc8ae003 = 1006806548。
 *   - PlaceItem 单人出发：抓包 28B（含显式写的默认值 field 4/5/6）；
 *     protobufjs 会省略默认值（0 / ""），编出来是 22B，语义相同。
 *   - ClaimLetter 请求 {letter_state:1} = 2B（08 01）。
 *   - GetDiaries 请求 {field_1:0}：官方客户端写成 2B（08 00），
 *     protobufjs 省略默认值 0、编出来是 0 字节，语义相同。
 */
'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const protobuf = require('protobufjs');
const { encodeVarintBytes, decodeVarintBytes } = require('../travel-client');
const { createTravelService, settleIsPending, ACTIVITY_BEGIN, ACTIVITY_END } = require('../service');
const {
    runTravelAutomation,
    isTravelAutomationEnabled,
    isActivityActive,
    rankTravelDogs,
    canTravel,
    canGuard,
    pickTravelFood,
    pickTravelToy,
    isTraveling,
} = require('../automation');

const PROTO_DIR = path.join(__dirname, '..', 'proto');

function loadRoot() {
    const root = new protobuf.Root();
    // 与 travel-client 一致：keepCase 必须开，否则 snake_case 字段会被静默丢掉。
    root.loadSync([path.join(PROTO_DIR, 'travel.proto'), path.join(PROTO_DIR, 'cardbook.proto')], { keepCase: true });
    root.resolveAll();
    return root;
}

describe('协议编解码（抓包实测值）', () => {
    it('SendInvite 的 uid 是 bytes 里手工塞的 varint：94cc8ae003 = 1006806548', () => {
        assert.equal(encodeVarintBytes(1006806548).toString('hex'), '94cc8ae003');
        assert.equal(decodeVarintBytes(Buffer.from('94cc8ae003', 'hex')), '1006806548');
        assert.equal(encodeVarintBytes(0).toString('hex'), '00');
        assert.equal(decodeVarintBytes(Buffer.from('00', 'hex')), '0');
    });

    it('PlaceItem 单人出发请求编码后是 22 字节（抓包 28B 含显式默认值，protobufjs 省略 0/"" 后 22B，语义相同），解码字段一致', () => {
        const root = loadRoot();
        const type = root.lookupType('gamepb.travelpb.PlaceItemRequest');
        const bytes = Buffer.from(type.encode(type.create({
            food: { id: 8010011, count: 1 },
            toy: { id: 70110003, count: 1 },
            dog_id: 90031,
            companion_uid: 0,
            companion_flag: 0,
            invite_code: '',
        })).finish());
        assert.equal(bytes.length, 22);
        assert.equal(bytes.toString('hex'), '0a07089bf2e8031001120708b396b721100118afbf05');
        const decoded = type.decode(bytes);
        assert.equal(decoded.food.id.toString(), '8010011');
        assert.equal(decoded.food.count.toString(), '1');
        assert.equal(decoded.toy.id.toString(), '70110003');
        assert.equal(decoded.dog_id.toString(), '90031');
    });

    it('ClaimLetter 请求 {letter_state:1} 是 2 字节 0801；GetDiaries {field_1:0} 编出来是 0 字节（默认值省略，语义同 0800）', () => {
        const root = loadRoot();
        const claimType = root.lookupType('gamepb.travelpb.ClaimLetterRequest');
        assert.equal(Buffer.from(claimType.encode(claimType.create({ letter_state: 1 })).finish()).toString('hex'), '0801');
        const diariesType = root.lookupType('gamepb.travelpb.GetDiariesRequest');
        assert.equal(Buffer.from(diariesType.encode(diariesType.create({ field_1: 0 })).finish()).toString('hex'), '');
    });

    it('TravelData 编解码往返：等级/行程/结算/信件字段一致', () => {
        const root = loadRoot();
        const type = root.lookupType('gamepb.travelpb.TravelData');
        const original = {
            basic: { level: 2, exp: 59 },
            trip: {
                owned_dogs: [{ dog_id: 90003, state: 1796998839 }, { dog_id: 90031, state: 0 }],
                dog_states: [{ dog_id: 90003, state: 2 }, { dog_id: 90031, state: 0 }],
                begin_time: 1796959048,
                end_time: 1796972728,
            },
            status: 1,
            settle: { cities: [{ city_id: 4010101, end_time: 1796972728 }] },
            letters: [{ state: 1, letter_id: 5, created_at: 1796978433, rewards: [{ id: 1005, count: 20 }], dog_id: 90003, begin_time: 1796972487 }],
            invite_code: 'test-uuid',
        };
        const bytes = Buffer.from(type.encode(type.create(original)).finish());
        const decoded = type.decode(bytes);
        assert.equal(decoded.basic.level.toString(), '2');
        assert.equal(decoded.basic.exp.toString(), '59');
        assert.equal(decoded.trip.dog_states[0].dog_id.toString(), '90003');
        assert.equal(decoded.trip.dog_states[0].state.toString(), '2');
        assert.equal(decoded.settle.cities[0].city_id.toString(), '4010101');
        assert.equal(decoded.letters[0].rewards[0].id.toString(), '1005');
        assert.equal(decoded.invite_code, 'test-uuid');
    });

    it('GetCardBook 请求 {book_id:1, field_2:0} 编出来是 0801（field_2 的默认值 0 被省略，语义同抓包的 08011000）', () => {
        const root = loadRoot();
        const type = root.lookupType('gamepb.cardbookpb.GetCardBookRequest');
        assert.equal(Buffer.from(type.encode(type.create({ book_id: 1, field_2: 0 })).finish()).toString('hex'), '0801');
    });
});

describe('结算待领判定', () => {
    it('cities 非空且 field_1 缺失 = 待领', () => {
        assert.equal(settleIsPending({ settle: { cities: [{ city_id: 4010101 }] } }), true);
    });
    it('field_1 是 0x65 已领标记 = 不待领', () => {
        assert.equal(settleIsPending({ settle: { field_1: Buffer.from([0x65]), cities: [{ city_id: 4010101 }] } }), false);
    });
    it('cities 为空 = 不待领；settle 为空 = 不待领', () => {
        assert.equal(settleIsPending({ settle: { cities: [] } }), false);
        assert.equal(settleIsPending({}), false);
        assert.equal(settleIsPending(null), false);
    });
});

describe('活动有效期', () => {
    it('开始前 / 进行中 / 结束后', () => {
        assert.equal(isActivityActive(ACTIVITY_BEGIN - 1), false);
        assert.equal(isActivityActive(ACTIVITY_BEGIN), true);
        assert.equal(isActivityActive(ACTIVITY_END), true);
        assert.equal(isActivityActive(ACTIVITY_END + 1), false);
    });
    it('自动化总开关未开时不启用', () => {
        assert.equal(isTravelAutomationEnabled({}), false);
        assert.equal(isTravelAutomationEnabled({ travel_auto_enabled: true }), false);
        assert.equal(isTravelAutomationEnabled({ travel_auto_enabled: true, travel_auto_claim_letter: true }), true);
    });
});

// 服务层夹具：一次归家待结算 + 一封待领信 + 90003 旅行中 + 90031 守护中。
function fixtureTravelData() {
    return {
        basic: { level: 2, exp: 59 },
        trip: {
            owned_dogs: [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }],
            dog_states: [{ dog_id: 90003, state: 2 }, { dog_id: 90031, state: 0 }],
            begin_time: 1796959048,
            end_time: 1796972728,
        },
        status: 1,
        settle: { cities: [{ city_id: 4010101, end_time: 1796972728 }], field_3: Buffer.from([0x01]) },
        remaining: [{ id: 8010011, count: 3 }, { id: 70110003, count: 2 }],
        foods: [
            { entry_id: 30001, food_id: 8010011, unlocked: 1, tier: { field_1: 4, field_2: 1 } },
            { entry_id: 30004, food_id: 8010014, unlocked: 1, tier: { field_1: 4, field_2: 1 } },
        ],
        letters: [{ state: 1, letter_id: 5, created_at: 1796978433, rewards: [{ id: 1005, count: 20 }], dog_id: 90003, begin_time: 1796972487 }],
        companions: [{ uid: 1224669173, nickname: '非仙', avatar: '', flag: 1 }],
        invite_code: 'test-uuid',
    };
}

function fixtureService(overrides = {}) {
    const mockClient = {
        getTravelInfo: async () => ({ data: overrides.travelData || fixtureTravelData() }),
        getCardBook: async () => ({ cards: [{ card_id: 1700001, count: 1 }] }),
        getDiaries: async () => ({ diaries: [] }),
        listSentInvites: async () => ({ invites: [], total: 0 }),
        listReceivedInvites: async () => ({ invites: [], total: 0 }),
        ...(overrides.client || {}),
    };
    return createTravelService({
        client: mockClient,
        getBagItems: async () => overrides.bagItems || [
            { id: 1700001, count: 1 },
            { id: 1010, count: 5 },
        ],
        getGuardDogId: async () => (overrides.guardDogId !== undefined ? overrides.guardDogId : '90031'),
        getServerTimeSec: () => overrides.nowSec || 1796965000,
        log: () => {},
    });
}

describe('服务层状态归一化', () => {
    it('等级/结算/狗状态/来信/同伴/碎片数', async () => {
        const svc = fixtureService();
        const state = await svc.getTravelActivity();
        assert.equal(state.activityId, 2026122501);
        assert.equal(state.level, 2);
        assert.equal(state.exp, 59);
        assert.equal(state.nextLevelExp, 1000);
        assert.equal(state.settlePending, true);
        assert.equal(state.trip.traveling, true);
        const dog90003 = state.dogs.find((d) => d.id === '90003');
        const dog90031 = state.dogs.find((d) => d.id === '90031');
        assert.equal(dog90003.busy, true);
        assert.equal(dog90003.state, 2);
        assert.equal(dog90031.guarding, true);
        assert.equal(dog90031.unlocked, true);
        assert.equal(state.letters.length, 1);
        assert.equal(state.letters[0].state, 1);
        assert.equal(state.letters[0].rewards[0].name, '金豆豆');
        assert.equal(state.companionCount, 1);
        assert.equal(state.companions[0].nickname, '非仙');
        assert.equal(state.cardChipCount, 5);
        assert.equal(state.collection.owned, 1);
        assert.equal(state.collection.total, 40);
        const food = state.foods.find((f) => f.id === '8010011');
        assert.equal(food.owned, 3);
        assert.equal(food.name, '宠物香肠');
        const toy = state.toys.find((t) => t.id === '70110003');
        assert.equal(toy.count, 2);
    });

    it('结算已领（0x65）时 settlePending 为 false', async () => {
        const data = fixtureTravelData();
        data.settle = { field_1: Buffer.from([0x65]), cities: [{ city_id: 4010101, end_time: 1796972728 }] };
        const svc = fixtureService({ travelData: data });
        const state = await svc.getTravelActivity();
        assert.equal(state.settlePending, false);
    });

    it('没有狗在旅行时 trip.traveling 为 false', async () => {
        const data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        data.trip.end_time = 0;
        const svc = fixtureService({ travelData: data });
        const state = await svc.getTravelActivity();
        assert.equal(state.trip.traveling, false);
    });

    it('GetTravelInfo 报 1000026 时自动领初始道具再重读', async () => {
        let infoCalls = 0;
        let claimCalls = 0;
        const svc = fixtureService({
            client: {
                getTravelInfo: async () => {
                    infoCalls += 1;
                    if (infoCalls === 1) throw new Error('gamepb.travelpb.TravelService.GetTravelInfo 错误: code=1000026 功能未开启');
                    return { data: fixtureTravelData() };
                },
                claimInitialItem: async () => { claimCalls += 1; return { data: fixtureTravelData() }; },
            },
        });
        const state = await svc.getTravelActivity();
        assert.equal(claimCalls, 1);
        assert.equal(infoCalls, 2);
        assert.equal(state.activityId, 2026122501);
    });

    it('非 1000026 错误不自动领初始道具，原样抛出', async () => {
        let claimCalls = 0;
        const svc = fixtureService({
            client: {
                getTravelInfo: async () => { throw new Error('gamepb.travelpb.TravelService.GetTravelInfo 错误: code=1000001 未知错误'); },
                claimInitialItem: async () => { claimCalls += 1; return {}; },
            },
        });
        await assert.rejects(() => svc.getTravelActivity(), /code=1000001/);
        assert.equal(claimCalls, 0);
    });
});

describe('自动化决策', () => {
    it('按旅行加点降序选狗', () => {
        const ranked = rankTravelDogs([
            { id: '90001', unlocked: true, speedBonus: 1, speed: 100 },
            { id: '90031', unlocked: true, speedBonus: 5, speed: 500 },
            { id: '90003', unlocked: true, speedBonus: 2, speed: 200 },
            { id: '90002', unlocked: false, speedBonus: 1, speed: 100 },
        ]);
        assert.deepEqual(ranked.map((d) => d.id), ['90031', '90003', '90001']);
    });

    it('canTravel：休息/疲劳/守护/旅行中都不能出游，空闲可以', () => {
        assert.equal(canTravel({ unlocked: true, state: 0 }), true);
        assert.equal(canTravel({ unlocked: true, state: 2, busy: true }), false);
        assert.equal(canTravel({ unlocked: true, state: 3, resting: true, restRemainingSec: 100 }), false);
        assert.equal(canTravel({ unlocked: true, state: 0, restRemainingSec: 60 }), false);
        assert.equal(canTravel({ unlocked: true, state: 4, fatigued: true }), false);
        assert.equal(canTravel({ unlocked: true, state: 0, guarding: true }), false);
        assert.equal(canTravel({ unlocked: false, state: 0 }), false);
    });

    it('canGuard：出游狗本身不能看护，其余空闲狗可以', () => {
        assert.equal(canGuard({ unlocked: true, state: 0, id: '90001' }, '90031'), true);
        assert.equal(canGuard({ unlocked: true, state: 0, id: '90031' }, '90031'), false);
        assert.equal(canGuard({ unlocked: true, state: 2, id: '90001' }, '90031'), false);
    });

    it('pickTravelFood：有库存的高等级优先；缺货时只在货币开关允许时才候选', () => {
        const state = {
            foods: [
                { id: '8010011', level: 1, unlockLevel: 1, rarity: 1, unlocked: true, owned: 3, shop: { goodsId: '30001', currency_id: '1001' } },
                { id: '8010014', level: 1, unlockLevel: 1, rarity: 4, unlocked: true, owned: 0, shop: { goodsId: '30004', currency_id: '1004' } },
                { id: '8010021', level: 2, unlockLevel: 6, rarity: 1, unlocked: true, owned: 0, shop: { goodsId: '30005', currency_id: '1001' } },
            ],
        };
        // 有库存的 8010011（1 级）优先于缺货的 2 级 8010021？不：排序按 level 降序，
        // 2 级在前但缺货且未开买开关时跳过，落到有库存的 8010011。
        assert.equal(pickTravelFood(state, {}).id, '8010011');
        // 允许金币购买时，缺货的 2 级 8010021 成为候选。
        assert.equal(pickTravelFood(state, { travel_auto_buy_food: true, travel_auto_buy_allow_gold: true }).id, '8010021');
        // 只允许钻石时：2 级（金币）跳过；同级的 8010014（稀有度 4，钻石可买）
        // 排在有库存的 8010011 前面，成为候选（按 level→稀有度排序，先买高稀有度）。
        assert.equal(pickTravelFood(state, { travel_auto_buy_food: true, travel_auto_buy_allow_diamond: true }).id, '8010014');
    });

    it('pickTravelToy：只从有库存的里挑稀有度高的；全没库存返回 null', () => {
        const state = { toys: [
            { id: '70110003', rarity: 1, count: 2 },
            { id: '70110001', rarity: 4, count: 0 },
            { id: '70110004', rarity: 2, count: 1 },
        ] };
        assert.equal(pickTravelToy(state).id, '70110004');
        assert.equal(pickTravelToy({ toys: [{ id: '70110001', rarity: 4, count: 0 }] }), null);
    });

    it('isTraveling：state=2 的狗或剩余行程都算旅行中', () => {
        assert.equal(isTraveling({ dogs: [{ state: 2 }], trip: { remainingSec: 0 } }), true);
        assert.equal(isTraveling({ dogs: [{ state: 0 }], trip: { remainingSec: 100 } }), true);
        assert.equal(isTraveling({ dogs: [{ state: 0 }], trip: { remainingSec: 0 } }), false);
    });
});

describe('自动化一轮', () => {
    const logs = [];
    function mockDeps(overrides = {}) {
        let state = overrides.state || {
            settlePending: true,
            trip: { remainingSec: 0, traveling: false },
            letters: [{ state: 1 }],
            dogs: [
                { id: '90031', name: '比熊犬', unlocked: true, state: 0, speedBonus: 5, speed: 500 },
                { id: '90003', name: '斑点狗', unlocked: true, state: 0, speedBonus: 2, speed: 200 },
            ],
            foods: [{ id: '8010011', name: '宠物香肠', level: 1, unlockLevel: 1, rarity: 1, unlocked: true, owned: 3, shop: { goodsId: '30001', currency_id: '1001' }, currency: '金币', price: 10000 }],
            toys: [{ id: '70110003', name: '小铜锅', rarity: 1, count: 2 }],
        };
        const calls = [];
        const deps = {
            getTravelActivity: async () => state,
            getTravelPass: async () => ({ claimable: [1], tiers: [] }),
            claimTravelLetter: async () => { calls.push('letter'); state = { ...state, letters: [] }; return { rewards: [{ id: '1005', count: 20 }] }; },
            claimTravelSettle: async () => { calls.push('settle'); state = { ...state, settlePending: false }; return { ok: true }; },
            claimTravelPass: async () => { calls.push('pass'); return { claimed: [1] }; },
            buyTravelFood: async () => { calls.push('buy'); return { ok: true }; },
            placeTravelItem: async (input) => { calls.push(['place', input]); return { ok: true }; },
            withdrawTravelDog: async () => { calls.push('withdraw'); return { ok: true }; },
            deployTravelDog: async () => { calls.push('deploy'); return { ok: true }; },
            getServerTimeSec: () => overrides.nowSec || 1796965000,
            log: (tag, msg) => logs.push(`${tag}:${msg}`),
            sleep: async () => {},
            ...overrides.deps,
        };
        return { deps, calls, setState: (s) => { state = s; } };
    }

    it('开关全开且空闲：领信 + 领结算 + 领战令 + 出发', async () => {
        const { deps, calls } = mockDeps();
        const automation = {
            travel_auto_enabled: true,
            travel_auto_claim_letter: true,
            travel_auto_claim_settle: true,
            travel_auto_claim_pass: true,
            travel_auto_start_trip: true,
        };
        const summary = await runTravelAutomation(automation, deps);
        assert.equal(summary.letters, 1);
        assert.equal(summary.settle, 1);
        assert.equal(summary.pass, 1);
        assert.equal(summary.trip, 1);
        assert.equal(summary.errors, 0);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.ok(place);
        assert.equal(place[1].dogId, '90031');
        assert.equal(place[1].foodId, '8010011');
        assert.equal(place[1].toyId, '70110003');
    });

    it('旅行中：不出发，其余领取照常', async () => {
        const { deps } = mockDeps({
            state: {
                settlePending: false,
                trip: { remainingSec: 3600, traveling: true },
                letters: [],
                dogs: [{ id: '90031', unlocked: true, state: 2, busy: true, speedBonus: 5, speed: 500 }],
                foods: [],
                toys: [],
            },
        });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true,
            travel_auto_claim_letter: true,
            travel_auto_claim_settle: true,
            travel_auto_start_trip: true,
        }, deps);
        assert.equal(summary.trip, 0);
        assert.equal(summary.skipped, false);
    });

    it('总开关未开：整轮跳过', async () => {
        const { deps } = mockDeps();
        const summary = await runTravelAutomation({}, deps);
        assert.equal(summary.skipped, true);
        assert.equal(summary.reason, 'disabled');
    });

    it('活动过期：整轮跳过', async () => {
        const { deps } = mockDeps({ nowSec: ACTIVITY_END + 100 });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true,
            travel_auto_claim_letter: true,
            travel_auto_start_trip: true,
        }, deps);
        assert.equal(summary.skipped, true);
        assert.equal(summary.reason, 'expired');
    });
});
