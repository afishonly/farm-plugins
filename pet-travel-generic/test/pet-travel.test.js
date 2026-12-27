/**
 * 川蜀纪行 · 宠物旅行插件测试（固定夹具，不连真实服务端、不登录真实账号）。
 * 跑：npm test（node --test pet-travel/test/）。
 *
 * 夹具来源：2026-12-11 WebSocket 抓包实测值（见 proto/*.proto 的注释）。
 *   - SendInvite 的 uid varint：假 uid 1000000001 编成 8194ebdc03。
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
    resolveAccountId,
    resolveTravelConfig,
    resolveTravelInviteTargets,
    checkTravelConfig,
    isTravelAutomationEnabled,
    isActivityActive,
    rankTravelDogs,
    canTravel,
    canGuard,
    pickTravelFood,
    pickTravelToy,
    parseUidList,
    isTraveling,
    isPendingReceivedInvite,
    sortReceivedInvites,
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
    it('SendInvite 的 uid 是 bytes 里手工塞的 varint：假 uid 1000000001 = 8194ebdc03', () => {
        assert.equal(encodeVarintBytes(1000000001).toString('hex'), '8194ebdc03');
        assert.equal(decodeVarintBytes(Buffer.from('8194ebdc03', 'hex')), '1000000001');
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


    it('日记奖励：现行分组 {kind, parts:[{item}]} 展开真物品，旧扁平 Item 仍兼容（不再显示未知物品 5×0）', async () => {
        const varint = (n) => {
            const out = [];
            let v = BigInt(n);
            do { let b = Number(v & 0x7fn); v >>= 7n; if (v) b |= 0x80; out.push(b); } while (v);
            return Buffer.from(out);
        };
        const field = (num, buf) => Buffer.concat([varint((num << 3) | 2), varint(buf.length), buf]);
        const item = (id, count) => Buffer.concat([varint(8), varint(id), varint(16), varint(count)]);
        const group = (kind, items) => Buffer.concat([
            varint(8), varint(kind),
            ...items.map(([id, count]) => field(2, field(1, item(id, count)))),
        ]);
        const grouped = [group(5, [[1103, 259]]), group(1, [[70110003, 1]]), group(2, [[1700002, 1]]), group(7, [[1005, 20], [730012, 1]])];
        const svc = fixtureService({
            client: {
                getDiaries: async () => ({
                    diaries: [
                        { state: 1, created_at: 1796984439, content: '<b>我同<color=#ff7418>【属于2】</color>的牧羊犬</b>', city: '成都', rewards: grouped },
                        { state: 1, created_at: 1796980000, content: '', city: '都江堰', rewards: [item(1103, 288), item(1005, 20)] },
                    ],
                }),
            },
        });
        const { diaries } = await svc.getTravelDiaries();
        assert.deepEqual(
            diaries[0].rewards.map((r) => [r.name, r.count]),
            [['探险经验', 259], ['小铜锅', 1], ['变脸', 1], ['金豆豆', 20], ['京彩亮相', 1]],
        );
        assert.deepEqual(
            diaries[1].rewards.map((r) => [r.name, r.count]),
            [['探险经验', 288], ['金豆豆', 20]],
        );
        // proto 里 rewards 按 bytes 接收：分组字节往返不丢、不误解。
        const root = loadRoot();
        const replyType = root.lookupType('gamepb.travelpb.GetDiariesReply');
        const bytes = Buffer.from(replyType.encode(replyType.create({
            diaries: [{ state: 1, city: '成都', rewards: grouped }],
        })).finish());
        const decoded = replyType.decode(bytes);
        assert.equal(decoded.diaries[0].rewards.length, 4);
        assert.ok(Buffer.from(decoded.diaries[0].rewards[0]).equals(grouped[0]));
    });

    it('日记颜色标签：<color=#ff7418> 与旧占位符形态都渲染成橙色 span，不漏 □#ff7418□', () => {
        const fs = require('node:fs');
        const src = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'plugin.js'), 'utf8');
        const start = src.indexOf('function esc');
        const end = src.indexOf('function mount');
        const renderDiaryContent = new Function(`${src.slice(start, end)}; return renderDiaryContent;`)();
        assert.equal(
            renderDiaryContent('<b>我同<color=#ff7418>【属于4】</color>的柯基</b>'),
            '<b>我同<span style="color:#ff7418">【属于4】</span>的柯基</b>',
        );
        assert.equal(
            renderDiaryContent('想给\u0003#ff7418\u0004【属于4】\u0005的柯基'),
            '想给<span style="color:#ff7418">【属于4】</span>的柯基',
        );
        assert.ok(!/[\u0001-\u0005]/.test(renderDiaryContent('<color = "#FF7418" >【属于4】</color>')));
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
    it('field_1 是 0x65 也判待领（实测领完后仍 101，标记区分不了领没领）', () => {
        assert.equal(settleIsPending({ settle: { field_1: Buffer.from([0x65]), cities: [{ city_id: 4010101 }] } }), true);
        assert.equal(settleIsPending({ settle: { field_1: { 0: 101 }, cities: [{ city_id: 4010101 }] } }), true);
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
    it('自动化启用判定：主开关默认关、子开关默认开', () => {
        assert.equal(isTravelAutomationEnabled({}), false);
        // 只开主开关：子开关缺失按默认开，启用。
        assert.equal(isTravelAutomationEnabled({ travel_auto_enabled: true }), true);
        // 子开关全部显式关：不启用。
        assert.equal(isTravelAutomationEnabled({
            travel_auto_enabled: true,
            travel_auto_claim_letter: false, travel_auto_claim_settle: false,
            travel_auto_claim_pass: false, travel_auto_claim_initial: false,
            travel_auto_claim_card: false, travel_auto_start_trip: false,
            travel_auto_invite: false, travel_auto_accept_invite: false,
        }), false);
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
        companions: [{ uid: 1000000001, nickname: '好友甲', avatar: '', flag: 1 }],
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
        claimedSettleFile: overrides.claimedSettleFile || '',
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
        // 90003 旅行中，settle 是上一趟残留，旅行中不判待领。
        assert.equal(state.settlePending, false);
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
        assert.equal(state.companions[0].nickname, '好友甲');
        assert.equal(state.cardChipCount, 5);
        assert.equal(state.collection.owned, 1);
        assert.equal(state.collection.total, 40);
        const food = state.foods.find((f) => f.id === '8010011');
        assert.equal(food.owned, 3);
        assert.equal(food.name, '宠物香肠');
        const toy = state.toys.find((t) => t.id === '70110003');
        assert.equal(toy.count, 2);
    });

    it('没旅行+有结算城市（field_1=0x65 也不信）时 settlePending 为 true', async () => {
        const data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        data.settle = { field_1: Buffer.from([0x65]), cities: [{ city_id: 4010101, end_time: 1796972728 }] };
        const svc = fixtureService({ travelData: data });
        const state = await svc.getTravelActivity();
        assert.equal(state.settlePending, true);
    });

    it('服务端回 1049013 后记账，同一结算单不再判待领', async () => {
        const data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        const svc = fixtureService({
            travelData: data,
            client: {
                claimSettle: async () => { throw new Error('code=1049013 没有可领取的结算'); },
            },
        });
        assert.equal((await svc.getTravelActivity()).settlePending, true);
        await assert.rejects(() => svc.claimTravelSettle(), /1049013/);
        assert.equal((await svc.getTravelActivity()).settlePending, false);
    });

    it('旧版记账文件（纯数组，含假已领）作废，结算仍判待领', async () => {
        const fs = require('node:fs');
        const os = require('node:os');
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pet-travel-')), 'claimed.json');
        fs.writeFileSync(file, JSON.stringify(['4010101:1796972728']));
        const data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        const svc = fixtureService({ travelData: data, claimedSettleFile: file });
        assert.equal((await svc.getTravelActivity()).settlePending, true);
    });

    it('结算领过后回包丢已领标记，同一结算单不再判待领', async () => {
        let data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        const svc = fixtureService({
            client: {
                getTravelInfo: async () => ({ data }),
                claimSettle: async () => ({ data }),
            },
        });
        assert.equal((await svc.getTravelActivity()).settlePending, true);
        await svc.claimTravelSettle();
        // 回包丢标记：cities 还在、field_1 没了，靠结算单记忆判已领。
        assert.equal((await svc.getTravelActivity()).settlePending, false);
        // 新一趟结算单（到达时刻不同）仍判待领。
        data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        data.settle = { cities: [{ city_id: 4010101, end_time: 1796972728 + 14400 }] };
        assert.equal((await svc.getTravelActivity()).settlePending, true);
    });

    it('邀请列表 pending 标记透传到 invites.sent', async () => {
        const svc = fixtureService({
            client: {
                listSentInvites: async () => ({
                    invites: [{ friend: { uid: 111, nickname: '好友甲' }, pending: 1, state: 1 }],
                    total: 1,
                }),
            },
        });
        const state = await svc.getTravelActivity();
        assert.equal(state.invites.sent[0].pending, true);
        assert.equal(state.invites.sent[0].state, 1);
    });

    it('没有狗在旅行时 trip.traveling 为 false', async () => {
        const data = fixtureTravelData();
        data.trip.dog_states = [{ dog_id: 90003, state: 0 }, { dog_id: 90031, state: 0 }];
        data.trip.end_time = 0;
        const svc = fixtureService({ travelData: data });
        const state = await svc.getTravelActivity();
        assert.equal(state.trip.traveling, false);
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
        // 休息倒计时走完但 state 仍停在 3（实测）：已歇够，可出游
        assert.equal(canTravel({ unlocked: true, state: 3, resting: true, restRemainingSec: 0, restEndTime: 1797084488 }), true);
        // state=3 且无休息结束时间戳：无法确认歇够，仍不出游
        assert.equal(canTravel({ unlocked: true, state: 3, resting: true, restRemainingSec: 0 }), false);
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

    it('明信片社交：收赠卡 + 同意求卡 + 赠重复 + 索要缺卡', async () => {
        const calls = [];
        const { deps } = mockDeps({
            state: {
                settlePending: false, trip: { remainingSec: 3600, traveling: true }, letters: [], dogs: [], foods: [], toys: [],
                cards: [
                    { id: '1700001', name: '茶馆', owned: true, count: 2 },
                    { id: '1700002', name: '熊猫', owned: false, count: 0 },
                ],
            },
            deps: {
                getTravelCardInbox: async () => [
                    { message: 'm1', kind: 1, uid: '111', cardId: '1700002', nickname: '甲' },
                    { message: 'm2', kind: 2, uid: '111', cardId: '1700001', nickname: '甲' },
                ],
                claimTravelCardGift: async (m) => { calls.push(['claim', m]); return { ok: true }; },
                agreeTravelCardRequest: async (m) => { calls.push(['agree', m]); return { ok: true }; },
                getTravelCardQuota: async () => ({ giveLeft: 3, askLeft: 1 }),
                getTravelCardHolders: async (cardId) => ({ holders: [{ uid: '111', count: cardId === '1700002' ? 2 : 0, valid: 1 }] }),
                giftTravelCard: async (uid, cardId) => { calls.push(['gift', uid, cardId]); return { ok: true }; },
                requestTravelCard: async (uid, cardId) => { calls.push(['request', uid, cardId]); return { ok: true }; },
            },
        });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_claim_letter: true,
            travel_auto_claim_card: true, travel_auto_invite_uids: '111',
        }, deps);
        assert.equal(summary.cards, 3);
        assert.deepEqual(calls, [['claim', 'm1'], ['agree', 'm2'], ['request', '111', '1700002']]);
    });

    it('明信片社交：claim_card 关着时整段不跑', async () => {
        let inboxReads = 0;
        const { deps } = mockDeps({
            state: {
                settlePending: false, trip: { remainingSec: 3600, traveling: true }, letters: [], dogs: [], foods: [], toys: [],
                cards: [{ id: '1700001', name: '茶馆', owned: true, count: 2 }],
            },
            deps: {
                getTravelCardInbox: async () => { inboxReads++; return []; },
            },
        });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_claim_letter: true,
            travel_auto_claim_card: false, travel_auto_invite_uids: '111',
        }, deps);
        assert.equal(summary.cards, 0);
        assert.equal(inboxReads, 0);
    });

    it('明信片互送：登记并集里的人也能互赠（自己名单只有一人）', async () => {
        const calls = [];
        const { deps } = mockDeps({
            state: {
                settlePending: false, trip: { remainingSec: 3600, traveling: true }, letters: [], dogs: [], foods: [], toys: [],
                cards: [{ id: '1700001', name: '变脸', owned: true, count: 2 }],
            },
            deps: {
                accountId: '6',
                cardPeers: { register: () => ['1000000001', '1000000002', '1000000003'] },
                getTravelCardInbox: async () => [],
                getTravelCardQuota: async () => ({ giveLeft: 3, askLeft: 1 }),
                // 名单里的甲、登记并集里的乙都有变脸，丙没这张
                getTravelCardHolders: async () => ({ holders: [{ uid: '1000000001', count: 1 }, { uid: '1000000002', count: 1 }] }),
                giftTravelCard: async (uid, cardId) => { calls.push(['gift', uid, cardId]); return { ok: true }; },
            },
        });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_claim_letter: true,
            travel_auto_claim_card: true, travel_auto_invite_uids: '1000000001',
        }, deps);
        assert.equal(summary.cards, 1);
        assert.deepEqual(calls, [['gift', '1000000003', '1700001']]);
    });

    it('初始道具：开关开且宿主提供能力时每轮尝试，成功计数', async () => {
        let claims = 0;
        const { deps } = mockDeps({
            deps: { claimTravelInitialItem: async () => { claims++; return { ok: true }; } },
        });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_claim_initial: true,
            travel_auto_claim_letter: false, travel_auto_claim_settle: false,
            travel_auto_claim_pass: false, travel_auto_claim_card: false,
            travel_auto_start_trip: false,
        }, deps);
        assert.equal(claims, 1);
        assert.equal(summary.initial, 1);
        assert.equal(summary.errors, 0);
    });

    it('初始道具：已领过报错静默不计异常；开关关/能力缺失不调用', async () => {
        let claims = 0;
        const failing = mockDeps({
            deps: { claimTravelInitialItem: async () => { claims++; throw new Error('已领取'); } },
        });
        const base = {
            travel_auto_enabled: true, travel_auto_claim_letter: false,
            travel_auto_claim_settle: false, travel_auto_claim_pass: false,
            travel_auto_claim_card: false, travel_auto_start_trip: false,
        };
        const summary = await runTravelAutomation({ ...base, travel_auto_claim_initial: true }, failing.deps);
        assert.equal(claims, 1);
        assert.equal(summary.initial, 0);
        assert.equal(summary.errors, 0);
        await runTravelAutomation({ ...base, travel_auto_claim_initial: false }, failing.deps);
        assert.equal(claims, 1);
        // 能力缺失（mockDeps 默认不提供）跳过不报错。
        const noApi = mockDeps();
        const summary2 = await runTravelAutomation({ ...base, travel_auto_claim_initial: true }, noApi.deps);
        assert.equal(summary2.initial, 0);
        assert.equal(summary2.errors, 0);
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

describe('同游（通用版）', () => {
    // 2026-12-12 北京时间 15:00（活动期内）。uid 均为假 uid。
    const NOW = Date.UTC(2026, 11, 12, 7, 0, 0) / 1000;

    function dog(id, name, speed, extra = {}) {
        return { id, name, unlocked: true, state: 0, speed, speedBonus: speed / 100, ...extra };
    }
    function baseState(overrides = {}) {
        return {
            settlePending: false,
            trip: { remainingSec: 0, traveling: false },
            letters: [],
            dogs: [
                dog('90031', '比熊犬', 500),
                dog('90021', '护主犬', 500),
                dog('90011', '柯基', 200),
                dog('90002', '牧羊犬', 100),
            ],
            foods: [
                { id: '8010011', name: '宠物香肠', level: 1, unlockLevel: 1, rarity: 1, unlocked: true, owned: 3, shop: { goodsId: '30001', currency_id: '1001' }, currency: '金币', price: 10000 },
                { id: '8010021', name: '宠物罐头', level: 2, unlockLevel: 2, rarity: 2, unlocked: true, owned: 1, shop: { goodsId: '30002', currency_id: '1001' }, currency: '金币', price: 30000 },
            ],
            toys: [{ id: '70110003', name: '小铜锅', rarity: 1, count: 2 }],
            invites: { sent: [], received: [] },
            companions: [],
            inviteDeadline: 0,
            guardDogId: '',
            ...overrides,
        };
    }
    function mockTravelDeps(state, nowSec = NOW) {
        const calls = [];
        let current = state;
        const deps = {
            getTravelActivity: async () => current,
            getTravelPass: async () => ({ claimable: [], tiers: [] }),
            claimTravelLetter: async () => ({ rewards: [] }),
            claimTravelSettle: async () => { current = { ...current, settlePending: false }; return { ok: true }; },
            claimTravelPass: async () => ({ claimed: [] }),
            buyTravelFood: async (goodsId) => {
                calls.push(['buy', goodsId]);
                current = {
                    ...current,
                    foods: current.foods.map((f) => (f.shop && f.shop.goodsId === goodsId ? { ...f, owned: f.owned + 1 } : f)),
                };
                return { ok: true };
            },
            placeTravelItem: async (input) => { calls.push(['place', input]); return { ok: true }; },
            withdrawTravelDog: async () => {
                calls.push('withdraw');
                current = {
                    ...current, guardDogId: '',
                    dogs: current.dogs.map((d) => ({ ...d, guarding: false })),
                };
                return { ok: true };
            },
            deployTravelDog: async (dogId) => {
                calls.push(['deploy', dogId]);
                current = { ...current, guardDogId: String(dogId) };
                return { ok: true };
            },
            sendTravelInvite: async (uid) => { calls.push(['invite', uid]); return { ok: true, expireMinutes: 30 }; },
            getServerTimeSec: () => nowSec,
            log: () => {},
            sleep: async () => {},
        };
        return { deps, calls };
    }
    const inviteAuto = {
        travel_auto_enabled: true,
        travel_auto_start_trip: true,
        travel_auto_buy_food: true,
        travel_auto_buy_allow_gold: true,
        travel_auto_invite: true,
        travel_auto_invite_uids: '1000000001',
    };
    const acceptAuto = {
        travel_auto_enabled: true,
        travel_auto_start_trip: true,
        travel_auto_buy_food: true,
        travel_auto_buy_allow_gold: true,
        travel_auto_accept_invite: true,
        travel_auto_accept_uids: '111,222',
    };

    it('parseUidList 去重；resolveTravelConfig 子开关默认值与显式值', () => {
        assert.deepEqual(parseUidList('111, 222，111'), ['111', '222']);
        const resolved = resolveTravelConfig({});
        assert.equal(resolved.travel_auto_claim_letter, true);
        assert.equal(resolved.travel_auto_claim_initial, true);
        assert.equal(resolved.travel_auto_claim_card, true);
        assert.equal(resolved.travel_auto_buy_allow_gold, true);
        assert.equal(resolved.travel_auto_buy_allow_coupon, false);
        assert.equal(resolved.travel_auto_buy_allow_diamond, false);
        assert.equal(resolved.travel_auto_invite, false);
        assert.equal(resolved.travel_auto_accept_invite, false);
        assert.equal(resolveTravelConfig({ travel_auto_claim_letter: false }).travel_auto_claim_letter, false);
        assert.equal(resolveAccountId({ env: { accountId: () => '8' } }), '8');
        assert.equal(resolveAccountId({}), '');
    });

    it('存量 companion 派生：inviter/rider/both，通用键存在时不派生', () => {
        const inviter = resolveTravelConfig({
            travel_companion_role: 'inviter', travel_companion_target_uid: '1000000001',
        });
        assert.equal(inviter.travel_auto_invite, true);
        assert.equal(inviter.travel_auto_invite_uids, '1000000001');
        assert.equal(inviter.travel_auto_accept_invite, false);

        const rider = resolveTravelConfig({
            travel_companion_role: 'rider', travel_companion_whitelist: '111,222',
        });
        assert.equal(rider.travel_auto_accept_invite, true);
        assert.equal(rider.travel_auto_accept_uids, '111,222');
        assert.equal(rider.travel_auto_invite, false);

        const both = resolveTravelConfig({
            travel_companion_role: 'both',
            travel_companion_target_uid: '1000000001',
            travel_companion_whitelist: '111',
        });
        assert.equal(both.travel_auto_invite, true);
        assert.equal(both.travel_auto_accept_invite, true);

        // 通用键明确关闭/空名单：不被存量派生覆盖。
        const explicitOff = resolveTravelConfig({
            travel_companion_role: 'inviter', travel_companion_target_uid: '1000000001',
            travel_auto_invite: false, travel_auto_invite_uids: '',
        });
        assert.equal(explicitOff.travel_auto_invite, false);
        assert.equal(explicitOff.travel_auto_invite_uids, '');

        // role=none 不派生。
        const none = resolveTravelConfig({
            travel_companion_role: 'none', travel_companion_target_uid: '1000000001',
        });
        assert.equal(none.travel_auto_invite, false);
    });

    it('resolveTravelInviteTargets：开关关或名单空都安全跳过，绝不退化全部好友', () => {
        assert.deepEqual(resolveTravelInviteTargets({
            travel_auto_invite: true, travel_auto_invite_uids: '',
            travel_auto_accept_invite: true, travel_auto_accept_uids: '',
        }), { inviteUids: [], acceptUids: [] });
        assert.deepEqual(resolveTravelInviteTargets({
            travel_auto_invite: false, travel_auto_invite_uids: '111',
            travel_auto_accept_invite: false, travel_auto_accept_uids: '222',
        }), { inviteUids: [], acceptUids: [] });
        assert.deepEqual(resolveTravelInviteTargets({
            travel_auto_invite: true, travel_auto_invite_uids: '111,222',
            travel_auto_accept_invite: true, travel_auto_accept_uids: '333',
        }), { inviteUids: ['111', '222'], acceptUids: ['333'] });
    });

    it('出发选狗按旅行加点、不排除比熊；出发后按邀请名单邀请', async () => {
        const { deps, calls } = mockTravelDeps(baseState());
        const summary = await runTravelAutomation(inviteAuto, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.equal(summary.errors, 0);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90031'); // 比熊加点最高，不再被排除
        assert.equal(place[1].foodId, '8010021'); // 高等级食物优先
        assert.deepEqual(calls.find((c) => Array.isArray(c) && c[0] === 'invite'), ['invite', '1000000001']);
    });

    it('邀请开关开但名单空：只出发不邀请任何人', async () => {
        const { deps, calls } = mockTravelDeps(baseState());
        const summary = await runTravelAutomation({ ...inviteAuto, travel_auto_invite_uids: '' }, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 0);
        assert.equal(calls.filter((c) => Array.isArray(c) && c[0] === 'invite').length, 0);
    });

    it('存量 inviter 配置（无通用键）靠派生出发+邀请', async () => {
        const { deps, calls } = mockTravelDeps(baseState());
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_start_trip: true,
            travel_companion_role: 'inviter', travel_companion_target_uid: '1000000001',
        }, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.deepEqual(calls.find((c) => Array.isArray(c) && c[0] === 'invite'), ['invite', '1000000001']);
    });

    it('通用键明确关闭时存量配置不再邀请', async () => {
        const { deps, calls } = mockTravelDeps(baseState());
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_start_trip: true,
            travel_companion_role: 'inviter', travel_companion_target_uid: '1000000001',
            travel_auto_invite: false, travel_auto_invite_uids: '',
        }, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 0);
        assert.equal(calls.filter((c) => Array.isArray(c) && c[0] === 'invite').length, 0);
    });

    it('旅行中邀请窗口未关：给名单内未上车的人补发；pending 未满30分钟不重复发', async () => {
        const traveling = () => {
            const state = baseState({
                trip: { remainingSec: 12000, traveling: true, beginTime: NOW - 600 },
                inviteDeadline: NOW + 3000,
            });
            state.dogs = state.dogs.map((d) => (d.name === '比熊犬' ? { ...d, state: 2, busy: true } : d));
            return state;
        };
        const resend = mockTravelDeps(traveling());
        const summary = await runTravelAutomation(inviteAuto, resend.deps);
        assert.equal(summary.trip, 0);
        assert.equal(summary.invited, 1);
        assert.deepEqual(resend.calls, [['invite', '1000000001']]);

        const pendingState = traveling();
        pendingState.invites = { sent: [{ uid: '1000000001', state: 1, pending: true }], received: [] };
        const pending = mockTravelDeps(pendingState);
        const pendingSummary = await runTravelAutomation(inviteAuto, pending.deps);
        assert.equal(pendingSummary.invited, 0);
        assert.equal(pending.calls.length, 0);

        // 出发满 30 分钟后 pending 邀请快过期，补发一张覆盖窗口后半段。
        const staleState = traveling();
        staleState.trip = { remainingSec: 10000, traveling: true, beginTime: NOW - 31 * 60 };
        staleState.inviteDeadline = NOW + 29 * 60;
        staleState.invites = { sent: [{ uid: '1000000001', state: 1, pending: true }], received: [] };
        const stale = mockTravelDeps(staleState);
        const staleSummary = await runTravelAutomation(inviteAuto, stale.deps);
        assert.equal(staleSummary.invited, 1);
    });

    it('食物库存为 0 时按货币开关自动购买再出发邀请', async () => {
        const state = baseState();
        state.foods = state.foods.map((f) => ({ ...f, owned: 0 }));
        const { deps, calls } = mockTravelDeps(state);
        const summary = await runTravelAutomation(inviteAuto, deps);
        assert.equal(summary.bought, 1);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'buy'));
    });

    it('settlePending 判 false 但行囊被结算卡住时，兜底领结算再出发；开关关不兜底', async () => {
        const ok = mockTravelDeps(baseState());
        let placeAttempts = 0;
        let settleClaims = 0;
        ok.deps.placeTravelItem = async (input) => {
            placeAttempts++;
            if (placeAttempts === 1) throw new Error('code=1049003 当前不能调整行囊');
            ok.calls.push(['place', input]);
            return { ok: true };
        };
        ok.deps.claimTravelSettle = async () => { settleClaims++; return { ok: true }; };
        const summary = await runTravelAutomation(
            { ...inviteAuto, travel_auto_claim_settle: true }, ok.deps);
        assert.equal(settleClaims, 1);
        assert.equal(placeAttempts, 2);
        assert.equal(summary.settle, 1);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.equal(summary.errors, 0);

        const off = mockTravelDeps(baseState());
        let offClaims = 0;
        off.deps.placeTravelItem = async () => { throw new Error('code=1049003 当前不能调整行囊'); };
        off.deps.claimTravelSettle = async () => { offClaims++; return { ok: true }; };
        const offSummary = await runTravelAutomation(
            { ...inviteAuto, travel_auto_claim_settle: false }, off.deps);
        assert.equal(offClaims, 0);
        assert.equal(offSummary.trip, 0);
        assert.equal(offSummary.errors, 1);
    });

    it('守护换岗出发：最高加点狗守护中先收回，出发后另一只接替看护', async () => {
        const state = baseState({ guardDogId: '90031' });
        state.dogs = state.dogs.map((d) => (d.name === '比熊犬' ? { ...d, guarding: true } : d));
        const { deps, calls } = mockTravelDeps(state);
        const summary = await runTravelAutomation(inviteAuto, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.guard, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90031');
        assert.ok(calls.includes('withdraw'));
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'deploy' && c[1] === '90021'));
    });

    it('守护换岗关着时不收回守护狗，选次高加点狗出发', async () => {
        const state = baseState({ guardDogId: '90031' });
        state.dogs = state.dogs.map((d) => (d.name === '比熊犬' ? { ...d, guarding: true } : d));
        const { deps, calls } = mockTravelDeps(state);
        const summary = await runTravelAutomation(
            { ...inviteAuto, travel_auto_guard_swap: false }, deps);
        assert.equal(summary.trip, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90021');
        assert.ok(!calls.includes('withdraw'));
    });

    it('按接受名单接车：刚发车/慢车也接，选狗不排除比熊，不带乘客食物/玩具', async () => {
        const state = baseState({
            invites: { sent: [], received: [{ state: 64, uid: '111', nickname: '好友甲', durationSec: 20000, field6: 60, inviteCode: 'code-1' }] },
        });
        const { deps, calls } = mockTravelDeps(state);
        const summary = await runTravelAutomation(acceptAuto, deps);
        assert.equal(summary.companion, 1);
        assert.equal(summary.errors, 0);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90031');
        // 乘客 food/toy 全省略（带了报 1049001），flag 填邀请 state 不是 1。
        assert.equal(place[1].foodId, '');
        assert.equal(place[1].toyId, '');
        assert.equal(place[1].companionUid, '111');
        assert.equal(place[1].companionFlag, 64);
        assert.equal(place[1].inviteCode, 'code-1');
    });

    it('存量 rider 配置（无通用键）靠派生接车', async () => {
        const state = baseState({
            invites: { sent: [], received: [{ state: 1, uid: '111', nickname: '好友甲', durationSec: 11952, field6: 600, inviteCode: 'code-1' }] },
        });
        const { deps } = mockTravelDeps(state);
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_start_trip: true,
            travel_companion_role: 'rider', travel_companion_whitelist: '111,222',
        }, deps);
        assert.equal(summary.companion, 1);
    });

    it('非接受名单邀请不接；名单空绝不接全部好友', async () => {
        const received = [{ state: 1, uid: '999', nickname: '陌生人', durationSec: 11952, field6: 600, inviteCode: 'code-9' }];
        const notListed = mockTravelDeps(baseState({ invites: { sent: [], received } }));
        const summary = await runTravelAutomation(
            { ...acceptAuto, travel_auto_start_trip: false }, notListed.deps);
        assert.equal(summary.companion, 0);
        assert.equal(notListed.calls.filter((c) => Array.isArray(c) && c[0] === 'place').length, 0);

        const emptyList = mockTravelDeps(baseState({
            invites: { sent: [], received: [{ state: 1, uid: '111', nickname: '好友甲', durationSec: 11952, field6: 600, inviteCode: 'code-1' }] },
        }));
        const emptySummary = await runTravelAutomation(
            { ...acceptAuto, travel_auto_start_trip: false, travel_auto_accept_uids: '' }, emptyList.deps);
        assert.equal(emptySummary.companion, 0);
        assert.equal(emptyList.calls.filter((c) => Array.isArray(c) && c[0] === 'place').length, 0);
    });

    it('接车优先于自己出发；没车时自己出发并邀请', async () => {
        const bothAuto = { ...inviteAuto, travel_auto_accept_invite: true, travel_auto_accept_uids: '111' };
        const withCar = mockTravelDeps(baseState({
            invites: { sent: [], received: [{ state: 1, uid: '111', nickname: '好友甲', durationSec: 11952, field6: 600, inviteCode: 'code-1' }] },
        }));
        const boarded = await runTravelAutomation(bothAuto, withCar.deps);
        assert.equal(boarded.companion, 1);
        assert.equal(boarded.invited, 0);

        const noCar = mockTravelDeps(baseState());
        const departed = await runTravelAutomation(bothAuto, noCar.deps);
        assert.equal(departed.companion, 0);
        assert.equal(departed.trip, 1);
        assert.equal(departed.invited, 1);
    });

    it('received 邀请 state 是车主行程状态：4/8/9 也接，companionFlag 原样填', async () => {
        assert.equal(isPendingReceivedInvite({ state: 1 }), true);
        assert.equal(isPendingReceivedInvite({ state: 4 }), true);
        assert.equal(isPendingReceivedInvite({ state: 8 }), true);
        assert.equal(isPendingReceivedInvite({ state: 9 }), true);
        assert.equal(isPendingReceivedInvite({ state: 0 }), false);
        assert.equal(isPendingReceivedInvite({}), false);
        const state = baseState({
            invites: { sent: [], received: [{ state: 4, uid: '111', nickname: '好友甲', durationSec: 13248, field6: 600, inviteCode: 'code-4' }] },
        });
        const { deps, calls } = mockTravelDeps(state);
        const summary = await runTravelAutomation(acceptAuto, deps);
        assert.equal(summary.companion, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].companionFlag, 4);
        assert.equal(place[1].inviteCode, 'code-4');
    });

    it('被过滤的邀请打日志带 uid/state/durationSec 与原因', async () => {
        const logs = [];
        const state = baseState({
            invites: { sent: [], received: [{ state: 1, uid: '999', nickname: '陌生人', durationSec: 13248, inviteCode: 'code-3' }] },
        });
        const { deps, calls } = mockTravelDeps(state);
        deps.log = (tag, msg) => logs.push(msg);
        const summary = await runTravelAutomation(
            { ...acceptAuto, travel_auto_start_trip: false }, deps);
        assert.equal(summary.companion, 0);
        assert.equal(calls.filter((c) => Array.isArray(c) && c[0] === 'place').length, 0);
        assert.ok(logs.some((msg) => msg.includes('被过滤') && msg.includes('uid=999')
            && msg.includes('state=1') && msg.includes('durationSec=13248')
            && msg.includes('不在接受名单')));
    });

    it('接车排序：优先窗口最紧的邀请，无时间字段保持服务端顺序', async () => {
        const sorted = sortReceivedInvites([
            { uid: 'a', beginTime: 2000 },
            { uid: 'b', beginTime: 1000 },
            { uid: 'c' },
        ]);
        assert.deepEqual(sorted.map((row) => row.uid), ['b', 'a', 'c']);
        assert.deepEqual(sortReceivedInvites([{ uid: 'x' }, { uid: 'y' }]).map((row) => row.uid), ['x', 'y']);
        const state = baseState({
            invites: {
                sent: [],
                received: [
                    { state: 4, uid: '222', nickname: '晚出发', durationSec: 13248, field6: 600, inviteCode: 'late', beginTime: NOW - 600 },
                    { state: 4, uid: '111', nickname: '早出发', durationSec: 13248, field6: 600, inviteCode: 'early', beginTime: NOW - 3000 },
                ],
            },
        });
        const { deps, calls } = mockTravelDeps(state);
        const summary = await runTravelAutomation(acceptAuto, deps);
        assert.equal(summary.companion, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].companionUid, '111');
        assert.equal(place[1].inviteCode, 'early');
    });

    it('配置自检：开关开名单空告警，存量名单被冲告警，正常不告警', () => {
        assert.deepEqual(checkTravelConfig({}), []);
        assert.deepEqual(checkTravelConfig(inviteAuto), []);
        assert.deepEqual(checkTravelConfig(acceptAuto), []);
        assert.equal(checkTravelConfig({ travel_auto_invite: true, travel_auto_invite_uids: '' }).length, 1);
        assert.equal(checkTravelConfig({ travel_auto_accept_invite: true, travel_auto_accept_uids: '' }).length, 1);
        const warnings = checkTravelConfig({
            travel_companion_role: 'none',
            travel_companion_target_uid: '1000000009',
        });
        assert.equal(warnings.length, 1);
        assert.ok(warnings[0].includes('配置可能被冲'));
    });
});
