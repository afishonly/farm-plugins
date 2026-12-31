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
    buildSeamlessStore,
    resolveAccountId,
    isTravelAutomationEnabled,
    isActivityActive,
    rankTravelDogs,
    canTravel,
    canGuard,
    pickTravelFood,
    pickTravelToy,
    pickRiderDog,
    companionRole,
    parseUidList,
    beijingHour,
    isTraveling,
    isFastCarInvite,
    isPendingReceivedInvite,
    sortReceivedInvites,
    checkCompanionConfig,
    resolveDepartDogName,
    recordCarSpecies,
    carSpecies,
    createBagItemsReader,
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
                    invites: [{ friend: { uid: 111, nickname: '小号' }, pending: 1, state: 1 }],
                    total: 1,
                }),
            },
        });
        const state = await svc.getTravelActivity();
        assert.equal(state.invites.sent[0].pending, true);
        assert.equal(state.invites.sent[0].state, 1);
    });

    it('背包读取先 getBag 再解析（宿主 getBagItems 是解析函数，无参恒空）', async () => {
        // 宿主 warehouse.getBagItems(reply) 形态：无参返回 []。
        const parse = (reply) => (reply && reply.item_bag && reply.item_bag.items) || (reply && reply.items) || [];
        const read = createBagItemsReader({
            game: {
                getBag: async () => ({ item_bag: { items: [{ id: 1010, count: 56 }] } }),
                getBagItems: parse,
            },
        }, null);
        assert.deepEqual(await read(), [{ id: 1010, count: 56 }]);
        // items 直挂形态 + warehouse 兜底。
        const read2 = createBagItemsReader({}, {
            getBag: async () => ({ items: [{ id: 1010, count: 3 }] }),
            getBagItems: parse,
        });
        assert.deepEqual(await read2(), [{ id: 1010, count: 3 }]);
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
        // 休息倒计时走完但 state 仍停在 3（失忆1比熊实测）：已歇够，可出游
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
            travel_auto_enabled: true, travel_auto_claim_letter: true, travel_companion_whitelist: '111',
        }, deps);
        assert.equal(summary.cards, 3);
        assert.deepEqual(calls, [['claim', 'm1'], ['agree', 'm2'], ['request', '111', '1700002']]);
    });

    it('明信片互送：登记并集里的小号也能互赠（同游白名单只有大号）', async () => {
        const calls = [];
        const { deps } = mockDeps({
            state: {
                settlePending: false, trip: { remainingSec: 3600, traveling: true }, letters: [], dogs: [], foods: [], toys: [],
                cards: [{ id: '1700001', name: '变脸', owned: true, count: 2 }],
            },
            deps: {
                accountId: '6',
                cardPeers: { register: () => ['1032734162', '1218757083', '1242986591'] },
                getTravelCardInbox: async () => [],
                getTravelCardQuota: async () => ({ giveLeft: 3, askLeft: 1 }),
                // 大号和心失忆都有变脸，属于没这张
                getTravelCardHolders: async () => ({ holders: [{ uid: '1032734162', count: 1 }, { uid: '1218757083', count: 1 }] }),
                giftTravelCard: async (uid, cardId) => { calls.push(['gift', uid, cardId]); return { ok: true }; },
            },
        });
        const summary = await runTravelAutomation({
            travel_auto_enabled: true, travel_auto_claim_letter: true, travel_companion_target_uid: '1032734162',
        }, deps);
        assert.equal(summary.cards, 1);
        assert.deepEqual(calls, [['gift', '1242986591', '1700001']]);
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

describe('同游联动', () => {
    // 2026-12-12 北京时间 15:00 / 21:00（活动期内）。
    const NOW_15 = Date.UTC(2026, 11, 12, 7, 0, 0) / 1000;
    const NOW_21 = Date.UTC(2026, 11, 12, 13, 0, 0) / 1000;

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
    function mockCompanionDeps(state, nowSec) {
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
            withdrawTravelDog: async () => { calls.push('withdraw'); return { ok: true }; },
            deployTravelDog: async (dogId) => { calls.push(['deploy', dogId]); return { ok: true }; },
            sendTravelInvite: async (uid) => { calls.push(['invite', uid]); return { ok: true, expireMinutes: 30 }; },
            getServerTimeSec: () => nowSec,
            scheduleTravelTick: (ms, label) => { calls.push(['schedule', ms, label]); },
            log: () => {},
            sleep: async () => {},
        };
        return { deps, calls };
    }
    const inviterAuto = {
        travel_auto_enabled: true,
        travel_auto_start_trip: true,
        travel_auto_buy_food: true,
        travel_auto_buy_allow_gold: true,
        travel_companion_role: 'inviter',
        travel_companion_target_uid: '1006806548',
    };
    const riderAuto = {
        travel_auto_enabled: true,
        travel_auto_claim_settle: true,
        travel_auto_buy_food: true,
        travel_auto_buy_allow_gold: true,
        travel_companion_role: 'rider',
        travel_companion_whitelist: '111,222',
    };

    it('beijingHour / parseUidList / companionRole 基础判定', () => {
        assert.equal(beijingHour(NOW_15), 15);
        assert.equal(beijingHour(NOW_21), 21);
        assert.deepEqual(parseUidList('111, 222，333'), ['111', '222', '333']);
        assert.equal(companionRole({ travel_companion_role: 'rider' }), 'rider');
        assert.equal(companionRole({ travel_companion_role: 'x' }), 'none');
        assert.equal(isTravelAutomationEnabled({ travel_auto_enabled: true, travel_companion_role: 'inviter' }), true);
    });

    it('排班 hold：大号在路上时留车等结束前55分钟，名额满也不单人发', async () => {
        const riderEnd = NOW_15 + 70 * 60;
        const store = { claims: [],
            read: () => ({ riderEnd, updatedAt: NOW_15, claims: store.claims }),
            claim: (end, id) => { if (store.claims.includes(id)) return true; if (store.claims.length >= 2) return false; store.claims.push(id); return true; } };
        for (const id of ['a','b']) {
            const { deps, calls } = mockCompanionDeps(baseState(), NOW_15);
            deps.seamless = store; deps.accountId = id;
            const summary = await runTravelAutomation(inviterAuto, deps);
            assert.equal(summary.trip, 0);
            assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'schedule'));
        }
        // 名额满的 c 没到发车点同样 hold，不许放行单人跑（2026-12-14 用户定）。
        const { deps } = mockCompanionDeps(baseState(), NOW_15);
        deps.seamless = store; deps.accountId = 'c';
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 0);
    });

    it('排班 hold 豁免：配对号 travel_companion_seamless=false 不等大号、不抢名额', async () => {
        const riderEnd = NOW_15 + 70 * 60;
        const store = { claims: [],
            read: () => ({ riderEnd, updatedAt: NOW_15, claims: store.claims }),
            claim: () => { throw new Error('配对号不应 claim 留车名额'); } };
        const { deps } = mockCompanionDeps(baseState(), NOW_15);
        deps.seamless = store; deps.accountId = '5';
        const summary = await runTravelAutomation(
            { ...inviterAuto, travel_companion_seamless: false }, deps);
        assert.equal(summary.trip, 1);
        assert.deepEqual(store.claims, []);
    });

    it('排班 hold 回归：发车点还差2小时多也 hold，不因等待太久放行', async () => {
        // 2026-12-14 属于实况：大号约14:01结束、发车点约13:06，
        // 10:50 比熊歇够时离发车点还有2小时多，旧逻辑只 hold 75 分钟内
        // 的排班，直接放行单人出发，下一环赶不上1小时邀请窗口。
        const riderEnd = NOW_15 + 3 * 3600 + 11 * 60;
        const store = { claims: [],
            read: () => ({ riderEnd, updatedAt: NOW_15 - 3600, claims: store.claims }),
            claim: (end, id) => { if (!store.claims.includes(id)) store.claims.push(id); return true; } };
        const { deps, calls } = mockCompanionDeps(baseState(), NOW_15);
        deps.seamless = store; deps.accountId = '8';
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 0);
        assert.ok(!calls.some((c) => Array.isArray(c) && c[0] === 'place'));
    });

    it('排班 hold：到发车点占到名额才发车，没名额顺延', async () => {
        const riderEnd = NOW_15 + 55 * 60; // 正好发车点
        const store = { claims: ['a'],
            read: () => ({ riderEnd, updatedAt: NOW_15, claims: store.claims }),
            claim: (end, id) => { if (store.claims.includes(id)) return true; if (store.claims.length >= 1) return false; store.claims.push(id); return true; } };
        const holder = mockCompanionDeps(baseState(), NOW_15);
        holder.deps.seamless = store; holder.deps.accountId = 'a';
        assert.equal((await runTravelAutomation(inviterAuto, holder.deps)).trip, 1);
        const waiter = mockCompanionDeps(baseState(), NOW_15);
        waiter.deps.seamless = store; waiter.deps.accountId = 'c';
        assert.equal((await runTravelAutomation(inviterAuto, waiter.deps)).trip, 0);
    });

    it('排班 hold：比熊发车点前歇不够释放名额且不出发', async () => {
        const riderEnd = NOW_15 + 70 * 60;
        const released = [];
        const store = { claims: ['8'],
            read: () => ({ riderEnd, updatedAt: NOW_15, claims: store.claims }),
            claim: () => { throw new Error('歇不够不应 claim'); },
            release: (end, id) => released.push([end, id]) };
        const state = baseState();
        state.dogs = state.dogs.map((d) => d.name === '比熊犬'
            ? { ...d, state: 3, restRemainingSec: 90 * 60 } : d);
        const { deps } = mockCompanionDeps(state, NOW_15);
        deps.seamless = store; deps.accountId = '8';
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 0);
        assert.deepEqual(released, [[riderEnd, '8']]);
    });

    it('无缝排班：rider 大号旅行中把结束时间写进共享文件，邀请方不写', async () => {
        const riderEnd = NOW_15 + 70 * 60;
        const writes = [];
        const store = { read: () => null, claim: () => false,
            writeRider: (end, now) => writes.push([end, now]) };
        const traveling = baseState({ trip: { remainingSec: 70 * 60, traveling: true, endTime: riderEnd } });
        const rider = mockCompanionDeps(traveling, NOW_15);
        rider.deps.seamless = store;
        await runTravelAutomation(riderAuto, rider.deps);
        assert.deepEqual(writes, [[riderEnd, NOW_15]]);
        const inviter = mockCompanionDeps(baseState(), NOW_15);
        inviter.deps.seamless = store; inviter.deps.accountId = 'a';
        await runTravelAutomation(inviterAuto, inviter.deps);
        assert.equal(writes.length, 1);
    });

    it('无缝排班回归：身份从 ctx.env.accountId 读，空身份不占名额，搭车轮只留1个', () => {
        // 2026-12-13 实况：插件读 ctx.accountId（宿主没注入）全员空身份，
        // claims=[""] 后 5 个小号全判已占名额，一起 hold 到发车点同时发车。
        assert.equal(resolveAccountId({ env: { accountId: () => '8' } }), '8');
        assert.equal(resolveAccountId({}), '');
        const fs = require('node:fs');
        const os = require('node:os');
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'seamless-')), 'rider.json');
        const store = buildSeamlessStore(null, file);
        const riderEnd = NOW_15 + 70 * 60;
        store.writeRider(riderEnd, NOW_15, 1); // 搭车轮留1
        assert.equal(store.claim(riderEnd, ''), false);
        assert.equal(store.claim(riderEnd, '8'), true);
        assert.equal(store.claim(riderEnd, '8'), true); // 同号重复 claim 仍是自己的名额
        assert.equal(store.claim(riderEnd, '9'), false); // 名额满，claim 失败后由排班 hold 顺延、不单人发
        assert.equal(store.claim(riderEnd, ''), false);
        store.writeRider(riderEnd + 3600, NOW_15, 2); // 发车轮留2，新一轮清旧 claims
        assert.equal(store.claim(riderEnd + 3600, '9'), true);
        assert.equal(store.claim(riderEnd + 3600, '11'), true);
        assert.equal(store.claim(riderEnd + 3600, '15'), false);
    });

    it('邀请方：比熊空闲出发后邀请大号', async () => {
        const { deps, calls } = mockCompanionDeps(baseState(), NOW_15);
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.equal(summary.errors, 0);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90031');
        assert.deepEqual(calls.find((c) => Array.isArray(c) && c[0] === 'invite'), ['invite', '1006806548']);
    });

    it('邀请方：settlePending 判 false 但行囊被结算卡住时，兜底领结算再出发', async () => {
        const { deps, calls } = mockCompanionDeps(baseState(), NOW_15);
        let placeAttempts = 0;
        let settleClaims = 0;
        deps.placeTravelItem = async (input) => {
            placeAttempts++;
            if (placeAttempts === 1) throw new Error('code=1049003 当前不能调整行囊');
            calls.push(['place', input]);
            return { ok: true };
        };
        deps.claimTravelSettle = async () => { settleClaims++; return { ok: true }; };
        const summary = await runTravelAutomation(
            { ...inviterAuto, travel_auto_claim_settle: true }, deps);
        assert.equal(settleClaims, 1);
        assert.equal(placeAttempts, 2);
        assert.equal(summary.settle, 1);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.equal(summary.errors, 0);
    });

    it('邀请方：自动领结算开关关着时行囊被卡不兜底领取', async () => {
        const { deps } = mockCompanionDeps(baseState(), NOW_15);
        let settleClaims = 0;
        deps.placeTravelItem = async () => { throw new Error('code=1049003 当前不能调整行囊'); };
        deps.claimTravelSettle = async () => { settleClaims++; return { ok: true }; };
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(settleClaims, 0);
        assert.equal(summary.trip, 0);
        assert.equal(summary.errors, 1);
    });

    it('邀请方：食物库存为 0 时自动购买再出发邀请', async () => {
        const state = baseState();
        state.foods = state.foods.map((f) => ({ ...f, owned: 0 }));
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.bought, 1);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 1);
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'buy'));
    });

    it('邀请方小号没护主犬：比熊出发后看护位空着，补一只空闲狗看护', async () => {
        const state = baseState({ guardDogId: '' });
        state.dogs = state.dogs.filter((d) => d.name !== '护主犬');
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.guard, 1);
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'deploy' && c[1] === '90011'));
    });

    it('邀请方：目标 pending 待响应时不重复发邀请', async () => {
        const state = baseState({
            trip: { remainingSec: 12000, traveling: true },
            inviteDeadline: NOW_15 + 600,
            invites: { sent: [{ uid: '1006806548', state: 1, pending: true }], received: [] },
        });
        state.dogs = state.dogs.map((d) => (d.name === '比熊犬' ? { ...d, state: 2, busy: true } : d));
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.invited, 0);
        assert.equal(calls.length, 0);
    });

    it('邀请方：比熊休息中不出发不邀请', async () => {
        const state = baseState();
        state.dogs = state.dogs.map((d) => (d.name === '比熊犬'
            ? { ...d, state: 3, resting: true, restRemainingSec: 7200 } : d));
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 0);
        assert.equal(summary.invited, 0);
        assert.equal(calls.length, 0);
    });

    it('邀请方：旅行中大号未上车且窗口未关，补发邀请', async () => {
        const state = baseState({
            trip: { remainingSec: 12000, traveling: true },
            inviteDeadline: NOW_15 + 600,
        });
        state.dogs = state.dogs.map((d) => (d.name === '比熊犬' ? { ...d, state: 2, busy: true } : d));
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(inviterAuto, deps);
        assert.equal(summary.trip, 0);
        assert.equal(summary.invited, 1);
        assert.deepEqual(calls, [['invite', '1006806548']]);
    });

    it('蹭车方 15 点：接白名单邀请，护主犬空闲可派（比熊排除），不带乘客食物/玩具', async () => {
        const state = baseState({
            invites: { sent: [], received: [{ state: 64, uid: '111', nickname: '小号1', durationSec: 11952, field6: 3600, inviteCode: 'code-1' }] },
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 1);
        assert.equal(summary.errors, 0);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90021');
        // 乘客 food/toy 全省略（带了报 1049001），flag 填邀请 state 不是 1。
        assert.equal(place[1].foodId, '');
        assert.equal(place[1].toyId, '');
        assert.equal(place[1].companionUid, '111');
        assert.equal(place[1].companionFlag, 64);
        assert.equal(place[1].inviteCode, 'code-1');
    });

    it('蹭车方 21 点：照常接车', async () => {
        const state = baseState({
            invites: { sent: [], received: [{ state: 1, uid: '222', nickname: '小号2', durationSec: 11952, field6: 3600, inviteCode: 'code-2' }] },
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_21);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90021');
    });

    it('蹭车方：非白名单邀请不接', async () => {
        const state = baseState({
            invites: { sent: [], received: [{ state: 1, uid: '999', nickname: '陌生人', durationSec: 11952, field6: 3600, inviteCode: 'code-9' }] },
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 0);
        assert.equal(calls.filter((c) => Array.isArray(c) && c[0] === 'place').length, 0);
    });

    it('蹭车方：护主犬守护中不打扰，只剩比熊时不接车', async () => {
        const state = baseState({
            guardDogId: '90021',
            invites: { sent: [], received: [{ state: 1, uid: '111', nickname: '小号1', durationSec: 11952, field6: 3600, inviteCode: 'code-1' }] },
        });
        state.dogs = state.dogs.map((d) => {
            if (d.name === '护主犬') return { ...d, guarding: true };
            if (d.name === '柯基' || d.name === '牧羊犬') return { ...d, state: 3, resting: true, restRemainingSec: 3600 };
            return d;
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 0);
        assert.equal(calls.length, 0);
    });

    it('pickRiderDog：比熊永不选，护主犬夜间可派', () => {
        const state = baseState();
        assert.equal(pickRiderDog(state, 15).name, '护主犬');
        assert.equal(pickRiderDog(state, 20).name, '护主犬');
        assert.equal(pickRiderDog(state, 23).name, '护主犬');
    });

    it('双角色大号：护主犬好了出发邀全部小号，夜间也出发', async () => {
        const bothAuto = {
            travel_auto_enabled: true,
            travel_auto_start_trip: true,
            travel_auto_buy_food: true,
            travel_auto_buy_allow_gold: true,
            travel_companion_role: 'both',
            travel_companion_depart_dog: 'guard',
            travel_companion_depart_first: true,
            travel_companion_target_uid: '111,222,333',
            travel_companion_whitelist: '',
            travel_companion_dog_pref: '柯基,斑点狗',
        };
        const day = mockCompanionDeps(baseState(), NOW_15);
        const summary = await runTravelAutomation(bothAuto, day.deps);
        assert.equal(summary.trip, 1);
        assert.equal(summary.invited, 3);
        const place = day.calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90021');

        const night = mockCompanionDeps(baseState(), NOW_21);
        const nightSummary = await runTravelAutomation(bothAuto, night.deps);
        assert.equal(nightSummary.trip, 1);
        assert.equal(nightSummary.invited, 3);
    });

    it('无白名单：只接 3 小时 50 分内的比熊/护主车；接车优先柯基', async () => {
        assert.equal(isFastCarInvite({ durationSec: 11952 }), true);
        assert.equal(isFastCarInvite({ durationSec: 13800 }), true);
        assert.equal(isFastCarInvite({ durationSec: 14000 }), false);
        const auto = {
            travel_auto_enabled: true,
            travel_auto_buy_food: true,
            travel_auto_buy_allow_gold: true,
            travel_companion_role: 'rider',
            travel_companion_whitelist: '',
            travel_companion_dog_pref: '柯基,斑点狗',
        };
        const slow = mockCompanionDeps(baseState({
            invites: { sent: [], received: [{ state: 1, uid: '999', nickname: '慢车', durationSec: 14000, inviteCode: 'slow-1' }] },
        }), NOW_15);
        assert.equal((await runTravelAutomation(auto, slow.deps)).companion, 0);

        const fast = mockCompanionDeps(baseState({
            invites: { sent: [], received: [{ state: 1, uid: '999', nickname: '快车', durationSec: 11952, field6: 3600, inviteCode: 'fast-1' }] },
        }), NOW_15);
        const summary = await runTravelAutomation(auto, fast.deps);
        assert.equal(summary.companion, 1);
        const place = fast.calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90011');
    });

    it('蹭车方：received 邀请 state=4（2026-12-13 实测）也接车', async () => {
        assert.equal(isPendingReceivedInvite({ state: 1 }), true);
        assert.equal(isPendingReceivedInvite({ state: 4 }), true);
        assert.equal(isPendingReceivedInvite({ state: 3 }), true);
        // state 是车主行程状态，2026-12-13 实测 8、9 也可上车；不再白名单过滤，
        // 没见过的新 state（如 10）也认，state=0/缺失才不认。
        assert.equal(isPendingReceivedInvite({ state: 8 }), true);
        assert.equal(isPendingReceivedInvite({ state: 9 }), true);
        assert.equal(isPendingReceivedInvite({ state: 10 }), true);
        assert.equal(isPendingReceivedInvite({ state: 0 }), false);
        assert.equal(isPendingReceivedInvite({}), false);
        const state = baseState({
            invites: { sent: [], received: [{ state: 4, uid: '111', nickname: '属于', durationSec: 13248, field6: 3600, inviteCode: 'code-4' }] },
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].companionUid, '111');
        assert.equal(place[1].inviteCode, 'code-4');
        assert.equal(place[1].companionFlag, 4);
    });

    it('蹭车方：被过滤的邀请打日志带 state/uid/durationSec', async () => {
        const logs = [];
        const state = baseState({
            invites: { sent: [], received: [{ state: 2, uid: '111', nickname: '小号1', durationSec: 13248, inviteCode: 'code-3' }] },
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        deps.log = (tag, msg) => logs.push(msg);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 0);
        assert.equal(calls.filter((c) => Array.isArray(c) && c[0] === 'place').length, 0);
        assert.ok(logs.some((msg) => msg.includes('被过滤') && msg.includes('uid=111')
            && msg.includes('state=2') && msg.includes('durationSec=13248')));
    });

    it('接车排序：优先窗口最紧的邀请，无时间字段保持服务端顺序', async () => {
        const sorted = sortReceivedInvites([
            { uid: 'a', beginTime: 2000 },
            { uid: 'b', beginTime: 1000 },
            { uid: 'c' },
        ]);
        assert.deepEqual(sorted.map((row) => row.uid), ['b', 'a', 'c']);
        assert.deepEqual(sortReceivedInvites([{ uid: 'x' }, { uid: 'y' }]).map((row) => row.uid), ['x', 'y']);
        // 集成：两张白名单邀请，先出发（窗口更紧）的排在后面也要先上。
        const state = baseState({
            invites: {
                sent: [],
                received: [
                    { state: 4, uid: '222', nickname: '晚出发', durationSec: 13248, field6: 3600, inviteCode: 'late', beginTime: NOW_15 - 600 },
                    { state: 4, uid: '111', nickname: '早出发', durationSec: 13248, field6: 3600, inviteCode: 'early', beginTime: NOW_15 - 3000 },
                ],
            },
        });
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(riderAuto, deps);
        assert.equal(summary.companion, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].companionUid, '111');
        assert.equal(place[1].inviteCode, 'early');
    });

    it('配置自检：role 被冲成 none 但其他同游键还有值时告警', async () => {
        assert.deepEqual(checkCompanionConfig({}), []);
        assert.deepEqual(checkCompanionConfig(riderAuto), []);
        assert.deepEqual(checkCompanionConfig(inviterAuto), []);
        const warnings = checkCompanionConfig({
            travel_companion_role: 'none',
            travel_companion_target_uid: '987654321',
            travel_companion_depart_dog: 'bichon',
        });
        assert.equal(warnings.length, 1);
        assert.ok(warnings[0].includes('配置可能被冲'));
        assert.equal(checkCompanionConfig({ travel_companion_role: 'inviter' }).length, 1);
        // 集成：告警进日志（唯一 uid 避开按天去重）。
        const logs = [];
        const { deps } = mockCompanionDeps(baseState(), NOW_15);
        deps.log = (tag, msg) => logs.push(msg);
        await runTravelAutomation({
            travel_auto_enabled: true,
            travel_auto_claim_letter: true,
            travel_companion_role: 'none',
            travel_companion_target_uid: '987654322',
        }, deps);
        assert.ok(logs.some((msg) => msg.includes('配置可能被冲')));
    });

    it('发车犬种扩展：任意标识/狗名可发车，非比熊不参与留车', async () => {
        assert.equal(resolveDepartDogName(''), '比熊犬');
        assert.equal(resolveDepartDogName('guard'), '护主犬');
        assert.equal(resolveDepartDogName('shepherd'), '牧羊犬');
        assert.equal(resolveDepartDogName('spot'), '斑点狗');
        assert.equal(resolveDepartDogName('柯基'), '柯基');
        assert.deepEqual(checkCompanionConfig({ ...inviterAuto, travel_companion_depart_dog: 'shepherd' }), []);
        // 牧羊犬发车：即使排班文件说大号在路上，也不 hold。
        const { deps, calls } = mockCompanionDeps(baseState(), NOW_15);
        deps.seamless = { read: () => ({ riderEnd: NOW_15 + 70 * 60, updatedAt: NOW_15, claims: [] }),
            claim: () => { throw new Error('非比熊不应 claim 名额'); } };
        const summary = await runTravelAutomation({ ...inviterAuto, travel_companion_depart_dog: 'shepherd' }, deps);
        assert.equal(summary.trip, 1);
        const place = calls.find((c) => Array.isArray(c) && c[0] === 'place');
        assert.equal(place[1].dogId, '90002');
    });

    it('任意出发小号：比熊休息也不等，派歇够的其它狗，比熊歇够在家看护', async () => {
        assert.equal(resolveDepartDogName('any'), '任意犬');
        // 宿主只放行 depart_dog=bichon/guard，any 标记可写 dog_pref 存住。
        const marked = baseState({ guardDogId: '' });
        marked.dogs = marked.dogs.filter((d) => d.name !== '护主犬');
        const m = mockCompanionDeps(marked, NOW_15);
        const summaryM = await runTravelAutomation(
            { ...inviterAuto, travel_companion_depart_dog: '', travel_companion_dog_pref: 'any,柯基', travel_companion_seamless: false }, m.deps);
        assert.equal(summaryM.trip, 1);
        assert.equal(m.calls.find((c) => Array.isArray(c) && c[0] === 'place')[1].dogId, '90011');
        // 比熊休息中、看护位空着：柯基出发，看护先补空闲狗。
        const resting = baseState({ guardDogId: '' });
        resting.dogs = resting.dogs.filter((d) => d.name !== '护主犬')
            .map((d) => (d.name === '比熊犬' ? { ...d, state: 3, resting: true, restRemainingSec: 3600 } : d));
        const a = mockCompanionDeps(resting, NOW_15);
        const summaryA = await runTravelAutomation(
            { ...inviterAuto, travel_companion_depart_dog: 'any', travel_companion_seamless: false }, a.deps);
        assert.equal(summaryA.trip, 1);
        assert.equal(a.calls.find((c) => Array.isArray(c) && c[0] === 'place')[1].dogId, '90011');
        // 比熊空闲在家：先启用比熊看护，再派柯基出发，不派比熊。
        const home = baseState({ guardDogId: '' });
        home.dogs = home.dogs.filter((d) => d.name !== '护主犬');
        const b = mockCompanionDeps(home, NOW_15);
        const summaryB = await runTravelAutomation(
            { ...inviterAuto, travel_companion_depart_dog: 'any', travel_companion_seamless: false }, b.deps);
        assert.equal(summaryB.trip, 1);
        assert.ok(b.calls.some((c) => Array.isArray(c) && c[0] === 'deploy' && c[1] === '90031'));
        assert.equal(b.calls.find((c) => Array.isArray(c) && c[0] === 'place')[1].dogId, '90011');
    });

    it('任意配对蹭车方：接任意时长的慢车，带非比熊狗，比熊看护', async () => {
        const state = baseState({
            guardDogId: '',
            invites: { sent: [], received: [{ state: 64, uid: '111', nickname: '配对小号', durationSec: 16000, field6: 3600, inviteCode: 'slow-any' }] },
        });
        state.dogs = state.dogs.filter((d) => d.name !== '护主犬');
        const { deps, calls } = mockCompanionDeps(state, NOW_15);
        const summary = await runTravelAutomation(
            { ...riderAuto, travel_companion_depart_dog: 'any', travel_companion_dog_pref: '柯基' }, deps);
        assert.equal(summary.companion, 1);
        assert.equal(calls.find((c) => Array.isArray(c) && c[0] === 'place')[1].dogId, '90011');
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'deploy' && c[1] === '90031'));
    });

    it('凑犬种：优先选车上没有的种类，都有了随便带', () => {
        recordCarSpecies('car-x', '护主犬');
        recordCarSpecies('car-x', '柯基');
        const state = baseState();
        const dog = pickRiderDog(state, 15, { prefNames: [], onCarSpecies: carSpecies('car-x') });
        assert.equal(dog.name, '牧羊犬');
        recordCarSpecies('car-x', '牧羊犬');
        const any = pickRiderDog(state, 15, { prefNames: [], onCarSpecies: carSpecies('car-x') });
        assert.equal(any.name, '护主犬');
        const bichon = pickRiderDog(state, 15, { prefNames: ['比熊犬'], onCarSpecies: carSpecies('car-x') });
        assert.equal(bichon.name, '比熊犬');
    });
});

describe('图鉴进度 / 文创藏品 / 防限流（1.2.38/1.2.39）', () => {
    const NOW = Date.UTC(2026, 11, 15, 8, 0, 0) / 1000;
    function collectDeps() {
        const calls = [];
        const deps = {
            getTravelActivity: async () => ({
                settlePending: false, trip: { remainingSec: 0 }, letters: [], dogs: [],
                foods: [], toys: [], invites: { sent: [], received: [] }, cards: [],
            }),
            getTravelPass: async () => ({ claimable: [] }),
            claimTravelLetter: async () => ({ rewards: [] }),
            claimTravelSettle: async () => ({ ok: true }),
            claimTravelPass: async () => ({ claimed: [] }),
            claimTravelInitialItem: async () => { calls.push('initial'); return { ok: true, alreadyClaimed: true }; },
            initialClaimState: { done: false },
            getBookProgress: async () => { calls.push('book-read'); return { owned: 12, claimed: [5], claimable: [10] }; },
            claimBookProgressReward: async (target) => { calls.push(['book-claim', target]); return { ok: true, target, items: [{ id: '1002', name: '点券', count: 200 }] }; },
            getCollectionActivationCandidates: async () => { calls.push('coll-read'); return [{ id: '730011', name: '麻到成功' }]; },
            activateCollection: async (id) => { calls.push(['activate', id]); return { ok: true, id, starLevel: 1 }; },
            getCollectionScoreRewardCandidates: async () => { calls.push('score-read'); return [{ score: 400 }]; },
            claimCollectionScoreReward: async () => { calls.push('score-claim'); return { ok: true, rewards: [{ id: '1002', name: '点券', count: 100 }] }; },
            collectCheckState: { lastAt: 0 },
            getServerTimeSec: () => NOW,
            log: () => {},
            sleep: async () => {},
        };
        return { deps, calls };
    }
    const auto = { travel_auto_enabled: true, travel_auto_claim_letter: true, travel_companion_role: 'none' };

    it('图鉴/藏品默认开：缺键也领，30 分钟内第二轮节流跳过', async () => {
        const { deps, calls } = collectDeps();
        const first = await runTravelAutomation(auto, deps);
        assert.equal(first.bookProgress, 1);
        assert.equal(first.collections, 1);
        assert.equal(first.collectionScore, 1);
        assert.ok(calls.includes('score-claim'));
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'book-claim' && c[1] === 10));
        assert.ok(calls.some((c) => Array.isArray(c) && c[0] === 'activate'));
        const second = await runTravelAutomation(auto, deps);
        assert.equal(second.bookProgress, 0);
        assert.equal(calls.filter((c) => c === 'book-read').length, 1);
    });

    it('显式关掉两个开关则不读不领；初始道具已领取只发一次', async () => {
        const { deps, calls } = collectDeps();
        await runTravelAutomation({ ...auto, travel_auto_claim_book_progress: false, travel_auto_activate_collection: false, travel_auto_claim_collection_score: false }, deps);
        assert.ok(!calls.includes('book-read') && !calls.includes('coll-read') && !calls.includes('score-read'));
        await runTravelAutomation(auto, deps);
        assert.equal(calls.filter((c) => c === 'initial').length, 1);
    });

    it('服务层：图鉴三态与可领档位、藏品候选只取 0 星已拥有', async () => {
        const catalog = {
            cards: Array.from({ length: 12 }, (_, i) => ({ id: 1700001 + i })),
            collection_rewards: [{ target: 5, item_id: 1002, count: 200 }, { target: 10, item_id: 1002, count: 200 }, { target: 20, item_id: 1002, count: 300 }],
            collections: [{ id: 730011, name: '麻到成功' }, { id: 730012, name: '京彩亮相' }],
            cities: [], dogs: [], foods: [], toys: [], letters: [], item_names: { 1002: '点券' },
        };
        const client = {
            getCardBook: async () => ({
                cards: catalog.cards.map((c) => ({ card_id: c.id, count: 1 })),
                albums: [{ book: 1, claimed: [1] }],
            }),
            getCollections: async () => ({
                details: [{ category: 1, current_score: 1200, claimed_reward_score: 400, collections: [
                    { collection_id: 730011, star_level: 0, own_count: 2 },
                    { collection_id: 730012, star_level: 1, own_count: 0 },
                ] }],
                display_slots: [{ slot_type: 1, display: { category: 1, item_id: 730012, pedestal_id: 0 } }],
            }),
            getTravelInfo: async () => ({ data: {} }),
            listSentInvites: async () => ({ invites: [] }),
            listReceivedInvites: async () => ({ invites: [] }),
            claimBookProgressReward: async (...args) => { client.claimArgs = args; return { items: [{ id: 1002, count: 200 }], album: { book: 1, claimed: [1, 2] } }; },
            claimCollectionReward: async () => ({ total_rewards: [{ id: 1002, count: 100 }], current_score: 1200, claimed_reward_score: 1000, claimed_scores: [1000] }),
        };
        const svc = createTravelService({ client, catalog, getServerTimeSec: () => NOW, inviteQuietMs: 0 });
        const progress = await svc.getBookProgress();
        assert.deepEqual(progress, { owned: 12, claimed: [1], claimable: [10] });
        const candidates = await svc.getCollectionActivationCandidates();
        assert.deepEqual(candidates.map((c) => c.id), ['730011']);
        const state = await svc.getTravelActivity();
        assert.deepEqual(state.collection.rewards.map((r) => r.state), ['claimed', 'claimable', 'locked']);
        assert.equal(state.collection.items[1].owned, true, '已激活藏品本体消耗完（ownCount=0）仍算拥有');
        assert.equal(state.collection.items[1].activated, true);
        assert.equal(state.collection.items[1].displayed, true);
        const claimed = await svc.claimBookProgressReward(10);
        assert.deepEqual(client.claimArgs, [], '官方固定请求不传档位（field1=0）');
        assert.deepEqual(claimed.claimed, [1, 2]);
        assert.deepEqual(claimed.newlyClaimed, [2]);
        const scoreCandidates = await svc.getCollectionScoreRewardCandidates();
        assert.deepEqual(scoreCandidates, [{ score: 1000 }]);
        const scoreClaimed = await svc.claimCollectionScoreReward();
        assert.equal(scoreClaimed.skipped, false);
        assert.deepEqual(scoreClaimed.claimedScores, [1000]);
        await assert.rejects(() => svc.claimBookProgressReward(7), /无效的图鉴进度档位/);
    });

    it('图鉴固定请求循环逐档领到目标档，无新增即停', async () => {
        const catalog = {
            cards: [], collections: [], cities: [], dogs: [], foods: [], toys: [], letters: [],
            collection_rewards: [{ target: 5 }, { target: 10 }, { target: 20 }],
            item_names: { 1002: '点券' },
        };
        let calls = 0;
        const client = {
            getCardBook: async () => ({ cards: [], albums: [{ book: 1, claimed: [] }] }),
            claimBookProgressReward: async () => {
                calls++;
                return { items: [{ id: 1002, count: 200 }], album: { book: 1, claimed: Array.from({ length: calls }, (_, i) => i + 1) } };
            },
        };
        const svc = createTravelService({ client, catalog, getServerTimeSec: () => NOW, inviteQuietMs: 0 });
        const result = await svc.claimBookProgressReward(20);
        assert.equal(calls, 3, '逐档发 3 次领满 1..3 档');
        assert.deepEqual(result.newlyClaimed, [1, 2, 3]);
        assert.equal(result.items.length, 3);
        // 无新增：回包 claimed 不变且无道具，立即停不重复发。
        let calls2 = 0;
        const client2 = {
            getCardBook: async () => ({ cards: [], albums: [{ book: 1, claimed: [1] }] }),
            claimBookProgressReward: async () => { calls2++; return { items: [], album: { book: 1, claimed: [1] } }; },
        };
        const svc2 = createTravelService({ client: client2, catalog, getServerTimeSec: () => NOW, inviteQuietMs: 0 });
        const result2 = await svc2.claimBookProgressReward(20);
        assert.equal(calls2, 1);
        assert.equal(result2.alreadyClaimed, true);
        assert.deepEqual(result2.newlyClaimed, []);
    });

    it('trip 轻读不打背包/日记/藏品，邀请名单限流退避重试', async () => {
        let bagReads = 0; let diaryReads = 0; let collectionReads = 0; let inviteTries = 0;
        const client = {
            getCardBook: async () => ({ cards: [], albums: [] }),
            getCollections: async () => { collectionReads++; return { details: [], display_slots: [] }; },
            getTravelInfo: async () => ({ data: {} }),
            getDiaries: async () => { diaryReads++; return { diaries: [] }; },
            listSentInvites: async () => {
                inviteTries++;
                if (inviteTries < 3) throw new Error('code=1000032 网络繁忙，请稍候再试');
                return { invites: [] };
            },
            listReceivedInvites: async () => ({ invites: [] }),
        };
        const svc = createTravelService({
            client, getServerTimeSec: () => NOW, inviteQuietMs: 0,
            invitesRetryDelays: [0, 1, 1, 1],
            getBagItems: async () => { bagReads++; return []; },
        });
        const state = await svc.getTravelTrip();
        assert.equal(bagReads, 0);
        assert.equal(diaryReads, 0);
        assert.equal(collectionReads, 0);
        assert.equal(inviteTries, 3);
        assert.equal(state.invites.degraded, false);
    });
});
