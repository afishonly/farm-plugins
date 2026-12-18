/**
 * 川蜀纪行 · 宠物旅行协议客户端。
 *
 * 自包含：从插件自带的 proto/travel.proto 与 proto/cardbook.proto 加载类型，
 * 经宿主的 sendMsgAsync 发包（服务名/方法名直接写进 GateMessage，不依赖
 * 宿主的 proto 注册——宿主没有旅行协议也能用）。
 *
 * sendMsg 由调用方注入（worker 侧默认用宿主 network.sendMsgAsync），
 * 便于单测用固定夹具替换。不要在这里直接登录真实账号。
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');

const TRAVEL_SERVICE = 'gamepb.travelpb.TravelService';
const CARDBOOK_SERVICE = 'gamepb.cardbookpb.CardBookService';
const COLLECTION_SERVICE = 'gamepb.collectionpb.CollectionService';
const ACTIVITY_SERVICE = 'gamepb.activitypb.ActivityService';

// SendInvite / AcceptInvite / RefuseInvite 的 uid 不是 int64 字段，
// 而是 bytes 里手工塞的 varint（抓包 94cc8ae003 解出 uid 1006806548）。
function encodeVarintBytes(value) {
    let n = BigInt(value);
    const out = [];
    do {
        let b = Number(n & 0x7fn);
        n >>= 7n;
        if (n) b |= 0x80;
        out.push(b);
    } while (n);
    return Buffer.from(out);
}

function decodeVarintBytes(buf) {
    if (!buf || !buf.length) return '0';
    let n = 0n;
    let shift = 0n;
    for (const b of buf) {
        n |= BigInt(b & 0x7f) << shift;
        if (!(b & 0x80)) break;
        shift += 7n;
    }
    return n.toString();
}

// protobufjs 把 int64 解成 Long；这里统一转成 JS 数字（旅行里的 id/时间戳
// 都远小于 2^53），bytes 保持 Buffer，方便上层按 0x65 标记判结算状态。
function toPlain(value) {
    if (value == null) return value;
    if (Buffer.isBuffer(value)) return value;
    if (value instanceof Uint8Array) return Buffer.from(value);
    if (typeof value === 'object' && typeof value.toNumber === 'function') {
        try { return value.toNumber(); } catch { return value.toString(); }
    }
    if (Array.isArray(value)) return value.map(toPlain);
    if (typeof value === 'object') {
        const out = {};
        for (const key of Object.keys(value)) out[key] = toPlain(value[key]);
        return out;
    }
    return value;
}

function loadProtobuf() {
    try {
        return require('protobufjs');
    } catch (err) {
        throw new Error(`宠物旅行插件需要 protobufjs（宿主 core 已依赖）：${err.message}`);
    }
}

// 宿主 network.sendMsgAsync 的默认来源（插件装在 core/plugins/pet-travel/ 时）。
function defaultSendMsg() {
    try {
        const network = require('../../src/utils/network');
        if (network && typeof network.sendMsgAsync === 'function') return network.sendMsgAsync;
    } catch { /* 未装进宿主时走注入的 sendMsg */ }
    return null;
}

let cachedRoot = null;
let cachedRootDir = '';

function loadRoot(protoDir) {
    if (cachedRoot && cachedRootDir === protoDir) return cachedRoot;
    const protobuf = loadProtobuf();
    const root = new protobuf.Root();
    const travelProto = path.join(protoDir, 'travel.proto');
    const cardbookProto = path.join(protoDir, 'cardbook.proto');
    const collectionProto = path.join(protoDir, 'collection.proto');
    for (const file of [travelProto, cardbookProto, collectionProto]) {
        if (!fs.existsSync(file)) throw new Error(`旅行协议文件缺失：${file}`);
    }
    // keepCase 必须开：协议字段是 snake_case（dog_id / letter_state），
    // 不开时 protobufjs 会把字段名转成 camelCase，create() 塞 snake_case
    // 会被静默丢掉、编出空包。宿主 proto.js 也是 keepCase: true。
    root.loadSync([travelProto, cardbookProto, collectionProto], { keepCase: true });
    root.resolveAll();
    cachedRoot = root;
    cachedRootDir = protoDir;
    return root;
}

function createTravelClient(options = {}) {
    const protoDir = options.protoDir || path.join(__dirname, 'proto');
    const root = loadRoot(protoDir);
    const sendMsg = options.sendMsg || defaultSendMsg();
    const log = typeof options.log === 'function' ? options.log : () => {};

    function lookup(typeName) {
        const type = root.lookupType(typeName);
        if (!type) throw new Error(`旅行协议类型缺失：${typeName}`);
        return type;
    }

    async function call(service, method, requestType, replyType, payload, tolerant = false) {
        if (!sendMsg) throw new Error('旅行协议客户端未接通宿主连接（sendMsg 未注入且宿主 network 不可用）');
        const reqType = lookup(requestType);
        const request = payload == null ? Buffer.alloc(0) : Buffer.from(reqType.encode(reqType.create(payload)).finish());
        const { body } = await sendMsg(service, method, request);
        if (!body || body.length === 0) return {};
        try {
            return toPlain(lookup(replyType).decode(body));
        } catch (error) {
            // BuyGoods 线上回包与本地 schema 不一致（固定 2 字节越界），
            // 网关错误码为 0 即购买成功，解码失败不能当购买失败中断自动化。
            if (!tolerant) throw error;
            log(`BuyGoods 回包解码失败（按购买成功处理，库存靠刷新核对）: ${error.message}`);
            return { decodeFailed: true };
        }
    }

    // 空请求的方法：直接发 0 字节。
    async function callEmpty(service, method, replyType) {
        if (!sendMsg) throw new Error('旅行协议客户端未接通宿主连接（sendMsg 未注入且宿主 network 不可用）');
        const { body } = await sendMsg(service, method, Buffer.alloc(0));
        if (!body || body.length === 0) return {};
        return toPlain(lookup(replyType).decode(body));
    }

    return {
        // ---- TravelService ----
        getTravelInfo: () => callEmpty(TRAVEL_SERVICE, 'GetTravelInfo', 'gamepb.travelpb.GetTravelInfoReply'),
        getTravelRedDot: () => callEmpty(TRAVEL_SERVICE, 'GetTravelRedDot', 'gamepb.travelpb.GetTravelRedDotReply'),
        claimInitialItem: () => callEmpty(TRAVEL_SERVICE, 'ClaimInitialItem', 'gamepb.travelpb.ClaimInitialItemReply'),
        getMap: () => callEmpty(TRAVEL_SERVICE, 'GetMap', 'gamepb.travelpb.GetMapReply'),
        listSentInvites: () => callEmpty(TRAVEL_SERVICE, 'ListSentInvites', 'gamepb.travelpb.ListSentInvitesReply'),
        listReceivedInvites: () => callEmpty(TRAVEL_SERVICE, 'ListReceivedInvites', 'gamepb.travelpb.ListReceivedInvitesReply'),
        getDiaries: (field1 = 0) => call(TRAVEL_SERVICE, 'GetDiaries', 'gamepb.travelpb.GetDiariesRequest', 'gamepb.travelpb.GetDiariesReply', { field_1: field1 }),
        claimLetter: () => call(TRAVEL_SERVICE, 'ClaimLetter', 'gamepb.travelpb.ClaimLetterRequest', 'gamepb.travelpb.ClaimLetterReply', { letter_state: 1 }),
        claimSettle: () => callEmpty(TRAVEL_SERVICE, 'ClaimSettle', 'gamepb.travelpb.ClaimSettleReply'),
        sendInvite: async (uid) => {
            if (!sendMsg) throw new Error('旅行协议客户端未接通宿主连接（sendMsg 未注入且宿主 network 不可用）');
            const reqType = lookup('gamepb.travelpb.SendInviteRequest');
            const request = Buffer.from(reqType.encode(reqType.create({ uid: encodeVarintBytes(uid) })).finish());
            const { body } = await sendMsg(TRAVEL_SERVICE, 'SendInvite', request);
            if (!body || body.length === 0) return {};
            return toPlain(lookup('gamepb.travelpb.SendInviteReply').decode(body));
        },
        // 接受 / 拒绝同游邀请：方法名与参数尚未经抓包证实（按 SendInvite 类比假定），
        // 服务端会直接返回错误原文；若服务端无此方法，按实际抓包修正。
        acceptInvite: async (uid) => {
            if (!sendMsg) throw new Error('旅行协议客户端未接通宿主连接（sendMsg 未注入且宿主 network 不可用）');
            const reqType = lookup('gamepb.travelpb.AcceptInviteRequest');
            const request = Buffer.from(reqType.encode(reqType.create({ uid: encodeVarintBytes(uid) })).finish());
            const { body } = await sendMsg(TRAVEL_SERVICE, 'AcceptInvite', request);
            if (!body || body.length === 0) return {};
            return toPlain(lookup('gamepb.travelpb.AcceptInviteReply').decode(body));
        },
        refuseInvite: async (uid) => {
            if (!sendMsg) throw new Error('旅行协议客户端未接通宿主连接（sendMsg 未注入且宿主 network 不可用）');
            const reqType = lookup('gamepb.travelpb.RefuseInviteRequest');
            const request = Buffer.from(reqType.encode(reqType.create({ uid: encodeVarintBytes(uid) })).finish());
            const { body } = await sendMsg(TRAVEL_SERVICE, 'RefuseInvite', request);
            if (!body || body.length === 0) return {};
            return toPlain(lookup('gamepb.travelpb.RefuseInviteReply').decode(body));
        },
        placeItem: (input) => {
            const payload = {
                food: input.foodId ? { id: Number(input.foodId), count: Number(input.foodCount || 1) } : undefined,
                toy: input.toyId ? { id: Number(input.toyId), count: Number(input.toyCount || 1) } : undefined,
                dog_id: Number(input.dogId),
                companion_uid: Number(input.companionUid || 0),
                companion_flag: Number(input.companionFlag || 0),
                invite_code: String(input.inviteCode || ''),
            };
            return call(TRAVEL_SERVICE, 'PlaceItem', 'gamepb.travelpb.PlaceItemRequest', 'gamepb.travelpb.PlaceItemReply', payload);
        },
        buyGoods: (goodsId, num = 1) => call(TRAVEL_SERVICE, 'BuyGoods', 'gamepb.travelpb.BuyGoodsRequest', 'gamepb.travelpb.BuyGoodsReply', { goods_id: Number(goodsId), num: Number(num) }, true),
        // 战令 Operate：101 查询档位、76 领取全部可领档（抓包实证）。
        operatePass: (activityId, operateType) => call(ACTIVITY_SERVICE, 'Operate', 'gamepb.travelpb.PassOperateRequest', 'gamepb.travelpb.PassOperateReply', { activity_id: Number(activityId), operate_type: Number(operateType) }),
        // ---- CardBookService ----
        getCardBook: (bookId = 1) => call(CARDBOOK_SERVICE, 'GetCardBook', 'gamepb.cardbookpb.GetCardBookRequest', 'gamepb.cardbookpb.GetCardBookReply', { book_id: bookId, field_2: 0 }),
        getDailyQuota: () => callEmpty(CARDBOOK_SERVICE, 'GetDailyQuota', 'gamepb.cardbookpb.GetDailyQuotaReply'),
        getFriendCardCounts: (cardId) => call(CARDBOOK_SERVICE, 'GetFriendCardCounts', 'gamepb.cardbookpb.GetFriendCardCountsRequest', 'gamepb.cardbookpb.GetFriendCardCountsReply', { card_id: Number(cardId) }),
        unlockCardByFragment: (cardId) => call(CARDBOOK_SERVICE, 'UnlockCardByFragment', 'gamepb.cardbookpb.UnlockCardByFragmentRequest', 'gamepb.cardbookpb.UnlockCardByFragmentReply', { card_id: Number(cardId) }),
        getCardInbox: () => callEmpty(CARDBOOK_SERVICE, 'GetCardInbox', 'gamepb.cardbookpb.GetCardInboxReply'),
        giftCard: (uid, cardId) => call(CARDBOOK_SERVICE, 'GiftCard', 'gamepb.cardbookpb.CardOrderRequest', 'gamepb.cardbookpb.GiftCardReply', { request: require('node:crypto').randomUUID(), uid: Number(uid), card_id: Number(cardId) }),
        requestCard: (uid, cardId) => call(CARDBOOK_SERVICE, 'RequestCard', 'gamepb.cardbookpb.CardOrderRequest', 'gamepb.cardbookpb.RequestCardReply', { request: require('node:crypto').randomUUID(), uid: Number(uid), card_id: Number(cardId) }),
        claimCardGift: (message) => call(CARDBOOK_SERVICE, 'ClaimCardGift', 'gamepb.cardbookpb.ClaimCardGiftRequest', 'gamepb.cardbookpb.ClaimCardGiftReply', { message: String(message) }),
        agreeCardRequest: (message) => call(CARDBOOK_SERVICE, 'AgreeCardRequest', 'gamepb.cardbookpb.AgreeCardRequestRequest', 'gamepb.cardbookpb.AgreeCardRequestReply', { message: String(message) }),
        rejectCardRequest: (message) => call(CARDBOOK_SERVICE, 'RejectCardRequest', 'gamepb.cardbookpb.RejectCardRequestRequest', 'gamepb.cardbookpb.RejectCardRequestReply', { message: String(message) }),
        // 官方固定请求：field1=0 不传档位、field2=1，服务端按进度逐档发下一档。
        claimBookProgressReward: () => call(CARDBOOK_SERVICE, 'ClaimBookProgressReward', 'gamepb.cardbookpb.ClaimBookProgressRewardRequest', 'gamepb.cardbookpb.ClaimBookProgressRewardReply', { tier: 0, field_2: 1 }),
        // ---- CollectionService（文创藏品 category=1）----
        getCollections: () => call(COLLECTION_SERVICE, 'GetCollections', 'gamepb.collectionpb.GetCollectionsRequest', 'gamepb.collectionpb.GetCollectionsReply', { categories: [1] }),
        claimCollectionReward: () => call(COLLECTION_SERVICE, 'ClaimCollectionReward', 'gamepb.collectionpb.ClaimCollectionRewardRequest', 'gamepb.collectionpb.ClaimCollectionRewardReply', { category: 1 }),
        upgradeCollection: (collectionId) => call(COLLECTION_SERVICE, 'UpgradeCollection', 'gamepb.collectionpb.UpgradeCollectionRequest', 'gamepb.collectionpb.UpgradeCollectionReply', { category: 1, collection_id: Number(collectionId) }),
        switchCollectionDisplay: (itemId, pedestalId = 0) => call(COLLECTION_SERVICE, 'SwitchSceneDisplay', 'gamepb.collectionpb.SwitchSceneDisplayRequest', 'gamepb.collectionpb.SwitchSceneDisplayReply', { display_slot: { slot_type: 1, display: { category: 1, item_id: Number(itemId), pedestal_id: Number(pedestalId) } } }),
        // ---- 工具 ----
        encodeVarintBytes,
        decodeVarintBytes,
        log,
    };
}

module.exports = { createTravelClient, encodeVarintBytes, decodeVarintBytes, toPlain, TRAVEL_SERVICE, CARDBOOK_SERVICE, COLLECTION_SERVICE };
