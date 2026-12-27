/**
 * 川蜀纪行 · 宠物旅行服务（worker 侧）。
 *
 * 把 TravelService / CardBookService 的原始回包归一化成前端直接消费的
 * 活动状态（getTravelActivity），并提供全部写动作。写动作与自动化共用
 * 同一套前置校验（状态由服务端回包判定，不拿旧快照发写请求）。
 *
 * 依赖全部注入（createTravelService(deps)），便于单测；worker 侧由
 * automation.js 用宿主的真实服务组装，main 侧不直接建服务。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ACTIVITY_ID = 2026122501;
const ACTIVITY_GROUP_ID = 2026122500;
// 活动窗口（与 plugin.json 的 window 一致）：2026-12-11 17:00 至 2027-01-09 23:59。
const ACTIVITY_BEGIN = 1796954400;
const ACTIVITY_END = 1799510399;
// 同游上车窗口：出发后 1 小时内可上车（2026-12-13 实测：整段约 3h40，
// 剩约 2h41 前仍可接受邀请）。单张邀请本身 30 分钟过期
// （SendInvite expire_minutes=30），窗口内可补发，故补发截止按 1 小时算。
const INVITE_WINDOW_SEC = 60 * 60;
// 好友邀请状态：1=可邀请 / 3=好友旅行中 / 6=已同行（抓包实测）。
const FRIEND_STATE = { INVITABLE: 1, TRAVELING: 3, COMPANION: 6 };
// 战令 Operate selector：75=解锁进阶（360 钻石）、76=领取档位（一次领全部可领档）。
const OPERATE_UNLOCK_ADVANCED = 75;
const OPERATE_CLAIM_TIERS = 76;
// 战令共 40 档，档位 i 需要积分 1000×(i-1)，Lv40 需 39000。
const PASS_TIER_COUNT = 40;
const PASS_TIER_POINTS_STEP = 1000;

function num(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

function str(value) {
    return value == null ? '' : String(value);
}

function loadCatalog() {
    return require(path.join(__dirname, 'data', 'travel-2026122501.json'));
}

// 游历结算待领 = 结算单 cities 非空（且这张单没真领过，见 settlePendingNow）。
// 不能用 settle.field_1 首字节 0x65 判已领：2026-12-12/13 实测领完结算后
// field_1 仍是 101（0x65）、cities 也还在，标记区分不了领没领；旧逻辑据此
// 判「不待领」还把结算单记账落盘，造成永久假阴性（多个账号被未领
// 结算卡行囊 1049003）。也别用 status 判：status 是行程序号。
function settleIsPending(data) {
    const settle = data && data.settle;
    if (!settle) return false;
    return (settle.cities || []).length > 0;
}

// 是否有狗在旅行中（dog_states state=2，与 tripDto 同口径）。旅行中 settle
// 可能是上一趟残留，此时不判待领、不发 ClaimSettle。
function isTravelingData(data) {
    const trip = (data && data.trip) || {};
    return (trip.dog_states || []).some((slot) => num(slot.state) === 2);
}

// 结算单特征键：城市 + 到达时刻。领过后记下，后续回包丢已领标记也不会重复判待领。
function settleKey(data) {
    const cities = (data && data.settle && data.settle.cities) || [];
    if (!cities.length) return '';
    return cities.map((c) => `${c.city_id || 0}:${c.end_time || 0}`).join(',');
}

function createTravelService(deps = {}) {
    const catalog = deps.catalog || loadCatalog();
    const client = deps.client;
    if (!client) throw new Error('旅行服务需要注入协议客户端（travel-client）');
    const log = typeof deps.log === 'function' ? deps.log : () => {};
    const getServerTimeSec = typeof deps.getServerTimeSec === 'function'
        ? deps.getServerTimeSec
        : () => Math.floor(Date.now() / 1000);
    // 背包读数（卡册并集 / 食物库存 / 碎片数）：worker 侧由 ctx.game.getBagItems 提供；
    // 未注入时返回空，界面只显示服务端直出的数据，不伪造。
    const claimedSettleKeys = new Set();
    const claimedSettleFile = deps.claimedSettleFile || '';
    if (claimedSettleFile) {
        try {
            const saved = JSON.parse(fs.readFileSync(claimedSettleFile, 'utf8'));
            // 只认 v2 格式（只在真领成功/1049013 时写入）。旧版纯数组里混着
            // 「判不待领就记账」的假已领记录，无法与真已领区分，整体作废：
            // 最多多发一次 ClaimSettle，服务端回 1049013 后按 v2 重新记账。
            const keys = saved && saved.v === 2 && Array.isArray(saved.keys) ? saved.keys : [];
            for (const key of keys) {
                if (key) claimedSettleKeys.add(String(key));
            }
        } catch { /* 无记账文件时从空开始 */ }
    }
    function rememberClaimedSettle(key) {
        if (!key || claimedSettleKeys.has(key)) return;
        claimedSettleKeys.add(key);
        if (!claimedSettleFile) return;
        try {
            fs.mkdirSync(path.dirname(claimedSettleFile), { recursive: true });
            fs.writeFileSync(claimedSettleFile, JSON.stringify({ v: 2, keys: [...claimedSettleKeys] }));
        } catch { /* 落盘失败不阻塞领取，内存记账仍生效 */ }
    }
    let lastSettleKey = '';
    function settlePendingNow(data) {
        const key = settleKey(data);
        if (key) lastSettleKey = key;
        if (isTravelingData(data)) return false;
        if (!settleIsPending(data)) return false;
        if (key && claimedSettleKeys.has(key)) return false;
        return true;
    }
    const getBagItems = typeof deps.getBagItems === 'function' ? deps.getBagItems : async () => [];
    // 守护中的狗 id：worker 侧由宿主 pets 服务的 GetDogInfo 归一化提供。
    const getGuardDogId = typeof deps.getGuardDogId === 'function' ? deps.getGuardDogId : async () => '';
    // 战令读/领：宿主 activity 服务（List 读档位、Operate 75/76 写）。
    const listActivityGroups = typeof deps.listActivityGroups === 'function' ? deps.listActivityGroups : null;
    const operateActivity = typeof deps.operateActivity === 'function' ? deps.operateActivity : null;
    // 狗的收回/部署：宿主 pets 服务（DogService.WithdrawDog / DeployDog）。
    const withdrawDog = typeof deps.withdrawDog === 'function' ? deps.withdrawDog : null;
    const deployDog = typeof deps.deployDog === 'function' ? deps.deployDog : null;

    const itemNames = catalog.item_names || {};
    const skillById = new Map((catalog.skills || []).map((s) => [str(s.skill_id), s]));
    const foodById = new Map((catalog.foods || []).map((f) => [str(f.food_id), f]));
    const dogById = new Map((catalog.dogs || []).map((d) => [str(d.dog_id), d]));
    const cityById = new Map((catalog.cities || []).map((c) => [str(c.city_id), c]));
    const cardById = new Map((catalog.cards || []).map((c) => [str(c.id), c]));
    const collectionById = new Map((catalog.collections || []).map((c) => [str(c.id), c]));
    const levelRows = catalog.levels || [];

    function itemDto(item) {
        const id = str(item && item.id);
        return {
            id,
            count: num(item && item.count),
            // item_names 没收录时回退到图鉴/藏品等目录名（如藏品 730012 京彩亮相），
            // 避免日记奖励显示「未知物品 <id>」。
            name: itemNames[id]
                || (collectionById.get(id) || {}).name
                || (cardById.get(id) || {}).name
                || (foodById.get(id) || {}).name
                || (dogById.get(id) || {}).name
                || (cityById.get(id) || {}).name
                || (id ? `未知物品 ${id}` : ''),
        };
    }


    // 日记奖励 field 7 有两种 wire 形态，proto 里按 bytes 原样接收、这里展开：
    //   旧版扁平 Item：{1: id, 2: count}
    //   现行分组：{1: kind, 2: [ {1: Item{1: id, 2: count}}, … ]}
    //   （kind 5=经验 / 1=道具 / 2=明信片 / 7=未知分组；只展开 parts，不看 kind 含义。
    //    旧版按 Item 解分组会把 kind 当物品 id、count 读不到变 0，界面显示「未知物品 5×0」。）
    function readWireFields(buf) {
        const fields = [];
        let pos = 0;
        const readVarint = () => {
            let value = 0n;
            let shift = 0n;
            while (pos < buf.length) {
                const byte = buf[pos++];
                value |= BigInt(byte & 0x7f) << shift;
                if (!(byte & 0x80)) return value;
                shift += 7n;
            }
            throw new Error('truncated varint');
        };
        while (pos < buf.length) {
            const tag = readVarint();
            const field = Number(tag >> 3n);
            const wire = Number(tag & 7n);
            if (wire === 0) {
                fields.push({ field, wire, value: readVarint() });
            } else if (wire === 2) {
                const len = Number(readVarint());
                if (pos + len > buf.length) throw new Error('truncated length-delimited field');
                fields.push({ field, wire, value: buf.subarray(pos, pos + len) });
                pos += len;
            } else if (wire === 5) {
                fields.push({ field, wire, value: buf.subarray(pos, pos + 4) });
                pos += 4;
            } else if (wire === 1) {
                fields.push({ field, wire, value: buf.subarray(pos, pos + 8) });
                pos += 8;
            } else {
                throw new Error(`unsupported wire type ${wire}`);
            }
        }
        return fields;
    }

    function itemFromWire(buf) {
        let id = 0n;
        let count = 0n;
        for (const f of readWireFields(buf)) {
            if (f.wire !== 0) continue;
            if (f.field === 1) id = f.value;
            else if (f.field === 2) count = f.value;
        }
        return id > 0n ? { id: id.toString(), count: Number(count) } : null;
    }

    function diaryRewardItems(rewards) {
        const items = [];
        for (const entry of Array.isArray(rewards) ? rewards : []) {
            try {
                if (Buffer.isBuffer(entry) || entry instanceof Uint8Array) {
                    const buf = Buffer.from(entry);
                    const fields = readWireFields(buf);
                    const parts = fields.filter((f) => f.field === 2 && f.wire === 2);
                    if (!parts.length) {
                        const item = itemFromWire(buf); // 旧版扁平 Item
                        if (item) items.push(item);
                        continue;
                    }
                    for (const part of parts) {
                        // part = {1: Item}；也兼容 part 本身就是 Item 的写法。
                        const inner = readWireFields(part.value).find((f) => f.field === 1 && f.wire === 2);
                        const item = itemFromWire(inner ? inner.value : part.value);
                        if (item) items.push(item);
                    }
                } else if (entry && Array.isArray(entry.parts)) {
                    for (const part of entry.parts) {
                        const item = part && (part.item || part);
                        if (item && str(item.id)) items.push(item);
                    }
                } else if (entry && str(entry.id)) {
                    items.push(entry);
                }
            } catch { /* 单条奖励解不开就跳过，不拖垮整篇日记 */ }
        }
        return items.filter((item) => str(item.id) && num(item.count) > 0);
    }

    function countById(items) {
        const map = new Map();
        for (const row of Array.isArray(items) ? items : []) {
            const id = str(row && (row.id ?? row.item_id));
            if (!id) continue;
            map.set(id, (map.get(id) || 0) + num(row.count));
        }
        return map;
    }

    function tripDto(data) {
        const trip = (data && data.trip) || {};
        const beginTime = num(trip.begin_time);
        const endTime = num(trip.end_time);
        const now = getServerTimeSec();
        const traveling = (trip.dog_states || []).some((slot) => num(slot.state) === 2);
        return {
            status: num(data && data.status),
            beginTime,
            endTime,
            remainingSec: traveling && endTime > now ? endTime - now : 0,
            traveling,
        };
    }

    function foodDto(food, data) {
        const remaining = (data && data.remaining) || [];
        const row = remaining.find((item) => str(item && item.id) === str(food.food_id));
        const entry = ((data && data.foods) || []).find((e) => str(e && e.food_id) === str(food.food_id));
        const owned = row ? num(row.count) : 0;
        return {
            id: str(food.food_id),
            name: food.name || '',
            desc: food.desc || '',
            tag: food.food_tag || '',
            level: num(food.level),
            rarity: num(food.rarity),
            travelMinutes: num(food.food_traveltime_min),
            placeMax: num(food.place_max),
            owned,
            unlocked: entry ? num(entry.unlocked) === 1 : true,
            unlockLevel: entry && entry.tier ? num(entry.tier.field_2) : num(food.level),
            shop: food.shop || null,
            currency: (food.shop && (food.shop.currency || itemNames[str(food.shop.currency_id)])) || '',
            price: food.shop ? num(food.shop.price) : 0,
        };
    }

    function cityDto(city, ownedCardIds, visitedCities) {
        const cards = (city.card_list || []).map((cardId) => {
            const card = cardById.get(str(cardId));
            return {
                id: str(cardId),
                name: card ? card.name : `未知明信片 ${cardId}`,
                desc: card ? card.desc : '',
                star: card ? num(card.star) : 0,
                cost: card ? num(card.cost) : 0,
                canExchange: card ? !!card.canExchange : false,
                owned: ownedCardIds.has(str(cardId)),
            };
        });
        return {
            id: str(city.city_id),
            name: city.name || '',
            desc: city.desc || '',
            hidden: !!city.is_lock_hide,
            visited: visitedCities.has(city.name) || visitedCities.has(str(city.city_id)),
            cards,
            collections: (city.collect_list || []).map((id) => str(id)),
        };
    }

    function collectionDto(data, ownedCardIds, cardCounts = new Map()) {
        const ownedCount = (catalog.cards || []).filter((c) => ownedCardIds.has(str(c.id))).length;
        return {
            total: (catalog.cards || []).length,
            owned: ownedCount,
            rewards: (catalog.collection_rewards || []).map((r) => ({
                target: num(r.target),
                itemId: str(r.item_id),
                itemName: r.item_name || itemNames[str(r.item_id)] || '',
                count: num(r.count),
                reached: ownedCount >= num(r.target),
            })),
            items: (catalog.collections || []).map((c) => ({
                id: str(c.id),
                name: c.name || '',
                desc: c.desc || '',
                effectDesc: c.effectDesc || '',
                rarity: num(c.rarity),
                series: c.series || '',
                city: c.city || '',
                owned: ownedCardIds.has(str(c.id)),
                count: cardCounts.get(str(c.id)) || 0,
            })),
        };
    }

    async function readInfo() {
        const reply = await client.getTravelInfo();
        return reply.data || reply || {};
    }

    async function readBagItems() {
        try {
            const items = await getBagItems();
            return Array.isArray(items) ? items : (items && items.items) || [];
        } catch { return []; }
    }

    async function readCardBookOwned() {
        try {
            const reply = await client.getCardBook(1);
            const counts = new Map();
            for (const c of reply.cards || []) counts.set(str(c.card_id), Math.max(1, num(c.count) || 1));
            return counts;
        } catch { return new Map(); }
    }

    async function readDiaries() {
        try {
            const reply = await client.getDiaries(0);
            const rows = (reply.diaries || []).map((row) => ({
                state: num(row.state),
                createdAt: num(row.created_at),
                content: String(row.content || ''),
                city: String(row.city || row.city_name || ''),
                dogName: String(row.dog_name || ''),
                dogId: str(row.dog_id),
                rewards: diaryRewardItems(row.rewards).map(itemDto),
                dateText: String(row.date_text || ''),
                weather: String(row.weather || ''),
                companionName: String(row.companion_name || ''),
            }));
            rows.sort((a, b) => b.createdAt - a.createdAt);
            return rows;
        } catch { return []; }
    }

    let lastInvites = { sent: [], received: [] };
    async function inviteCall(fn) {
        // 邀请列表撞网关限流 1000032 时退避重试，参数错误不重试。
        let lastError;
        for (const delay of [0, 400, 800]) {
            if (delay) await new Promise((r) => setTimeout(r, delay));
            try { return await fn(); } catch (error) {
                lastError = error;
                if (!/1000032|网络繁忙|timeout|超时/i.test(String((error && error.message) || error))) throw error;
            }
        }
        throw lastError;
    }
    async function readInvites() {
        const out = { sent: [], received: [], degraded: false };
        try {
            const reply = await inviteCall(() => client.listSentInvites());
            out.sent = (reply.invites || []).map((row) => {
                const friend = row.friend || {};
                return {
                    uid: str(friend.uid),
                    nickname: String(friend.nickname || ''),
                    avatar: String(friend.avatar || ''),
                    level: num(friend.level),
                    state: num(row.state),
                    pending: num(row.pending) === 1,
                    beginTime: num(row.begin_time),
                    endTime: num(row.end_time),
                };
            });
        } catch { out.degraded = true; out.sent = lastInvites.sent; }
        try {
            const reply = await inviteCall(() => client.listReceivedInvites());
            out.received = (reply.invites || []).map((row) => ({
                state: num(row.state),
                uid: str(row.uid),
                nickname: String(row.nickname || ''),
                avatar: String(row.avatar || ''),
                durationSec: num(row.duration_sec),
                durationMin: num(row.duration_min),
                field6: num(row.field_6),
                field8: num(row.field_8),
                inviteCode: String(row.invite_code || ''),
                // 车主行囊（2026-12-25 抓包 field10/11/12），透传备用。
                ownerToy: row.owner_toy ? { id: str(row.owner_toy.id), count: num(row.owner_toy.count) } : null,
                ownerDogId: str(row.owner_dog_id),
                ownerFood: row.owner_food ? { id: str(row.owner_food.id), count: num(row.owner_food.count) } : null,
                // 实测回包没有时间字段（只有 duration_sec 整段时长）；若服务端
                // 以后下发出发/过期时刻，透传给自动化按上车窗口紧迫度排序。
                beginTime: num(row.begin_time ?? row.invited_at ?? row.created_at),
                endTime: num(row.end_time),
                expireTime: num(row.expire_time ?? row.deadline),
            }));
        } catch { out.degraded = true; out.received = lastInvites.received; }
        if (!out.degraded) lastInvites = { sent: out.sent, received: out.received };
        return out;
    }

    function ownedCardIds(bagItems) {
        const owned = new Set();
        for (const row of Array.isArray(bagItems) ? bagItems : []) {
            const id = str(row && (row.id ?? row.item_id));
            if (cardById.has(id)) owned.add(id);
        }
        return owned;
    }

    async function getTravelActivity() {
        const [data, bagItems, guardDogId, diaries, bookOwned] = await Promise.all([
            readInfo(), readBagItems(), getGuardDogId(), readDiaries(), readCardBookOwned(),
        ]);
        const owned = ownedCardIds(bagItems);
        for (const id of bookOwned.keys()) owned.add(id);
        const counts = countById(bagItems);
        const invites = await readInvites();
        const now = getServerTimeSec();
        const trip = tripDto(data);
        const visitedCities = new Set(diaries.map((row) => row.city).filter(Boolean));
        const ownedDogIds = new Set(((data.trip && data.trip.owned_dogs) || []).map((slot) => str(slot.dog_id)));
        const dogStateMap = new Map(((data.trip && data.trip.dog_states) || []).map((slot) => [str(slot.dog_id), num(slot.state)]));
        // trip.owned_dogs 的 field 2 是休息结束时间戳（不是 state）。
        const restEndMap = new Map(((data.trip && data.trip.owned_dogs) || []).map((slot) => [str(slot.dog_id), num(slot.state)]));
        const wireCompanions = ((data && data.companions) || [])
            .map((row) => ({ uid: str(row.uid), nickname: String(row.nickname || ''), avatar: String(row.avatar || '') }))
            .filter((row) => row.uid && row.uid !== '0');
        const sentCompanions = (invites.sent || [])
            .filter((row) => num(row.state) === FRIEND_STATE.COMPANION)
            .map((row) => ({ uid: row.uid, nickname: row.nickname, avatar: row.avatar }));
        const companions = wireCompanions.length ? wireCompanions : sentCompanions;
        const level = Math.max(1, num(data.basic && data.basic.level) || 1);
        const exp = Math.max(0, num(data.basic && data.basic.exp) || 0);
        const nextLevel = levelRows.find((row) => num(row.level) === level);
        const nextLevelExp = nextLevel ? num(nextLevel.exp) : 0;
        const inviteDeadline = trip.beginTime > 0 ? trip.beginTime + INVITE_WINDOW_SEC : 0;
        return {
            activityId: ACTIVITY_ID,
            groupId: ACTIVITY_GROUP_ID,
            title: '川蜀纪行',
            serverTime: now,
            beginTime: ACTIVITY_BEGIN,
            endTime: ACTIVITY_END,
            active: now >= ACTIVITY_BEGIN && now <= ACTIVITY_END,
            trip,
            settlePending: settlePendingNow(data),
            level,
            exp,
            nextLevelExp,
            levelSkills: (nextLevel && nextLevel.unlock_skill_ids != null
                ? String(nextLevel.unlock_skill_ids).split(';').filter(Boolean) : [])
                .map((id) => ({ id, name: String((skillById.get(id) || {}).name || id), desc: String((skillById.get(id) || {}).desc || '') })),
            guardDogId,
            dogs: (catalog.dogs || []).map((dog) => {
                const id = str(dog.dog_id);
                const state = dogStateMap.get(id) ?? 0;
                const restEnd = restEndMap.get(id) || 0;
                return {
                    id,
                    name: String(dog.name || ''),
                    speed: num(dog.speed),
                    skills: String(dog.skill_ids || '').split(';').filter(Boolean),
                    skillList: String(dog.skill_ids || '').split(';').filter(Boolean).map((sid) => ({
                        id: sid,
                        name: String((skillById.get(sid) || {}).name || sid),
                        desc: String((skillById.get(sid) || {}).desc || ''),
                    })),
                    skillDesc: String(dog.skill_desc || ''),
                    speedBonus: Math.round(num(dog.speed) / 100 * 10) / 10,
                    unlocked: ownedDogIds.has(id),
                    state,
                    busy: state === 2,
                    resting: state === 3,
                    restEndTime: restEnd,
                    restRemainingSec: Math.max(0, restEnd - now),
                    fatigued: state === 4,
                    guarding: guardDogId === id,
                    shop: dog.shop || null,
                };
            }),
            foods: (catalog.foods || []).map((food) => foodDto(food, data)),
            toys: (catalog.toys || []).map((toy) => {
                const row = ((data && data.remaining) || []).find((item) => str(item && item.id) === str(toy.toy_id));
                return {
                    id: str(toy.toy_id),
                    name: String(toy.name || ''),
                    type: String(toy.toy_type || ''),
                    desc: String(toy.desc || ''),
                    rarity: num(toy.rarity),
                    count: row ? num(row.count) : 0,
                };
            }),
            cities: (catalog.cities || []).map((city) => cityDto(city, owned, visitedCities)),
            diaries,
            collection: collectionDto(data, owned, bookOwned),
            cards: (catalog.cards || []).map((c) => ({
                id: str(c.id), name: c.name || '', rarity: num(c.rarity),
                owned: owned.has(str(c.id)), count: bookOwned.get(str(c.id)) || 0,
            })),
            letters: ((data && data.letters) || []).map((letter) => {
                const letterRow = (catalog.letters || []).find((l) => num(l.letter_id) === num(letter.letter_id));
                return {
                    state: num(letter.state),
                    letterId: num(letter.letter_id),
                    createdAt: num(letter.created_at),
                    rewards: (letter.rewards || []).map(itemDto),
                    dogId: str(letter.dog_id),
                    dogName: (dogById.get(str(letter.dog_id)) || {}).name || '',
                    beginTime: num(letter.begin_time),
                    content: letterRow ? letterRow.content : '',
                };
            }),
            placement: data.placement ? {
                food: data.placement.food ? itemDto(data.placement.food) : null,
                toy: data.placement.toy ? itemDto(data.placement.toy) : null,
            } : null,
            remaining: ((data && data.remaining) || []).map(itemDto),
            companions,
            companionCount: companions.length,
            inviteCode: String((data && data.invite_code) || ''),
            inviteDeadline,
            invites,
            cardChipCount: counts.get(str(catalog.card_chip && catalog.card_chip.id)) || 0,
            cardQuota: null,
        };
    }

    async function getTravelMap() {
        const data = await readInfo();
        const diaries = await readDiaries();
        const visitedCities = new Set(diaries.map((row) => row.city).filter(Boolean));
        return {
            area: catalog.area || {},
            cities: (catalog.cities || []).map((city) => ({
                id: str(city.city_id),
                name: city.name || '',
                desc: city.desc || '',
                hidden: !!city.is_lock_hide,
                visited: visitedCities.has(city.name),
                cards: (city.card_list || []).map((id) => str(id)),
                collections: (city.collect_list || []).map((id) => str(id)),
            })),
            trip: tripDto(data),
        };
    }

    async function getTravelDiaries() {
        return { diaries: await readDiaries() };
    }

    // 川蜀纪行战令（成长基金）：40 档，档位 i 需积分 1000×(i-1)。
    // tier.state：1=未达成 / 2=可领取 / 3=已领取。Operate 76 一次领掉全部可领档。
    async function getTravelPass() {
        const tiers = [];
        let points = 0;
        let advancedUnlocked = false;
        if (listActivityGroups) {
            try {
                const groups = await listActivityGroups();
                const list = Array.isArray(groups) ? groups : (groups && groups.list) || [];
                const group = list.find((g) => num(g && (g.activity_id ?? g.id)) === ACTIVITY_ID
                    || num(g && (g.group_id ?? g.activity_group_id)) === ACTIVITY_GROUP_ID);
                const fund = group && (group.growth_fund || group.growthFund || (group.data && group.data.growth_fund));
                if (fund) {
                    points = num(fund.points ?? fund.point ?? fund.total_points);
                    advancedUnlocked = !!fund.advanced_unlocked;
                    const fundTiers = fund.tiers || fund.tier_list || [];
                    for (let i = 1; i <= PASS_TIER_COUNT; i++) {
                        const row = fundTiers.find((t) => num(t.tier ?? t.level ?? t.index) === i) || {};
                        tiers.push({
                            tier: i,
                            points: PASS_TIER_POINTS_STEP * (i - 1),
                            state: num(row.state) || 1,
                            rewards: (row.rewards || row.items || []).map(itemDto),
                        });
                    }
                }
            } catch (err) {
                log('川蜀纪行战令读取失败', String((err && err.message) || err));
            }
        }
        if (!tiers.length) {
            for (let i = 1; i <= PASS_TIER_COUNT; i++) {
                tiers.push({ tier: i, points: PASS_TIER_POINTS_STEP * (i - 1), state: 1, rewards: [] });
            }
        }
        return {
            activityId: ACTIVITY_ID,
            points,
            advancedUnlocked,
            tiers,
            claimable: tiers.filter((t) => t.state === 2).map((t) => t.tier),
        };
    }

    async function claimTravelPass() {
        if (!operateActivity) throw new Error('宿主未提供 activity Operate 能力，无法领取战令');
        const result = await operateActivity(ACTIVITY_ID, OPERATE_CLAIM_TIERS);
        return { ok: true, result: result || null };
    }

    async function unlockTravelPassAdvanced() {
        if (!operateActivity) throw new Error('宿主未提供 activity Operate 能力，无法解锁进阶');
        const result = await operateActivity(ACTIVITY_ID, OPERATE_UNLOCK_ADVANCED);
        return { ok: true, result: result || null };
    }

    async function placeTravelItem(input = {}) {
        const companionUid = input.companionUid || input.companion_uid || 0;
        // 同游上车行囊是车主的，乘客自带 food/toy 报 1049001「不是行囊道具」
        // （2026-12-25 抓包：接受邀请 PlaceItem 两字段全省略）。有 companionUid
        // 时强制省略 food/toy，旧调用方带了也剥掉；companionFlag 填邀请 state。
        const foodId = companionUid ? '' : (input.foodId || input.food_id);
        const toyId = companionUid ? '' : (input.toyId || input.toy_id);
        const dogId = input.dogId || input.dog_id;
        if (!foodId && !companionUid) throw new Error('出发需要先选行囊食物');
        if (!dogId) throw new Error('出发需要先选宠物犬');
        const reply = await client.placeItem({
            foodId: foodId ? String(foodId) : '',
            foodCount: Number(input.foodCount || input.food_count || 1),
            toyId: toyId ? String(toyId) : '',
            toyCount: Number(input.toyCount || input.toy_count || 1),
            dogId: String(dogId),
            companionUid,
            companionFlag: input.companionFlag || input.companion_flag || 0,
            inviteCode: input.inviteCode || input.invite_code || '',
        });
        return { ok: true, data: reply.data || reply || null };
    }

    async function sendTravelInvite(uid) {
        if (!uid) throw new Error('邀请好友同游需要好友 uid');
        const reply = await client.sendInvite(String(uid));
        return { ok: true, status: num(reply.status), expireMinutes: num(reply.expire_minutes), inviteCode: String(reply.invite_code || '') };
    }

    async function acceptTravelInvite(uid) {
        if (!uid) throw new Error('接受同游邀请需要邀请人 uid');
        await client.acceptInvite(String(uid));
        return { ok: true };
    }

    async function refuseTravelInvite(uid) {
        if (!uid) throw new Error('拒绝同游邀请需要邀请人 uid');
        await client.refuseInvite(String(uid));
        return { ok: true };
    }

    async function claimTravelInitialItem() {
        const reply = await client.claimInitialItem();
        return { ok: true, data: reply.data || reply || null };
    }

    async function claimTravelLetter() {
        const reply = await client.claimLetter();
        return { ok: true, rewards: (reply.rewards || []).map(itemDto) };
    }

    async function claimTravelSettle() {
        try {
            const reply = await client.claimSettle();
            const key = settleKey(reply.data || reply) || lastSettleKey;
            if (key) rememberClaimedSettle(key);
            return { ok: true, data: reply.data || reply || null };
        } catch (error) {
            // 服务端明确说没有可领取的结算（1049013）：这张结算单已处理完，
            // 记账后状态不再判待领；错误仍上抛，自动化按已清标记继续。
            const message = String((error && error.message) || error);
            if (/1049013|没有可领取|无可领取/.test(message) && lastSettleKey) {
                rememberClaimedSettle(lastSettleKey);
            }
            throw error;
        }
    }

    async function buyTravelFood(goodsId, count = 1) {
        if (!goodsId) throw new Error('购买行囊食物需要 goodsId');
        const reply = await client.buyGoods(String(goodsId), Number(count));
        return { ok: true, rewards: (reply.rewards || []).map(itemDto) };
    }

    async function withdrawTravelDog() {
        if (!withdrawDog) throw new Error('宿主未提供收回守护能力');
        await withdrawDog();
        return { ok: true };
    }

    async function deployTravelDog(dogId) {
        if (!dogId) throw new Error('启用看护需要狗 id');
        if (!deployDog) throw new Error('宿主未提供启用看护能力');
        await deployDog(String(dogId));
        return { ok: true };
    }

    async function unlockTravelCard(cardId) {
        if (!cardId) throw new Error('解锁明信片需要 cardId');
        await client.unlockCardByFragment(Number(cardId));
        return { ok: true };
    }

    async function getTravelCardHolders(cardId) {
        if (!cardId) throw new Error('查好友持有需要 cardId');
        const reply = await client.getFriendCardCounts(Number(cardId));
        return {
            cardId: str(cardId),
            holders: (reply.counts || []).map((row) => ({ uid: str(row.uid), count: num(row.count), valid: num(row.valid), unlocked: num(row.unlocked) })),
        };
    }

    async function getTravelCardInbox() {
        const reply = await client.getCardInbox();
        return (reply.messages || []).map((row) => ({
            message: String(row.message || ''), kind: num(row.kind), uid: str(row.uid),
            cardId: str(row.card_id), nickname: String(row.nickname || ''), createdAt: num(row.created_at),
        })).filter((row) => row.message && row.cardId && row.cardId !== '0');
    }
    async function giftTravelCard(uid, cardId) {
        const reply = await client.giftCard(uid, cardId);
        return { ok: true, giftsLeft: num(reply.gifts_left) };
    }
    async function requestTravelCard(uid, cardId) {
        const reply = await client.requestCard(uid, cardId);
        return { ok: true, askLeft: num(reply.ask_left) };
    }
    async function claimTravelCardGift(message) {
        const reply = await client.claimCardGift(message);
        return { ok: true, cardId: str(reply.card && reply.card.card_id), count: num(reply.card && reply.card.count) };
    }
    async function agreeTravelCardRequest(message) {
        const reply = await client.agreeCardRequest(message);
        return { ok: true, cardId: str(reply.card && reply.card.card_id), giftsLeft: num(reply.gifts_left) };
    }
    async function getTravelCardQuota() {
        try {
            const reply = await client.getDailyQuota();
            return { giveLeft: num(reply.give_left), askLeft: num(reply.ask_left) };
        } catch { return { giveLeft: null, askLeft: null }; }
    }

    return {
        getTravelActivity,
        getTravelMap,
        getTravelDiaries,
        getTravelPass,
        claimTravelPass,
        unlockTravelPassAdvanced,
        placeTravelItem,
        sendTravelInvite,
        acceptTravelInvite,
        refuseTravelInvite,
        claimTravelInitialItem,
        claimTravelLetter,
        claimTravelSettle,
        buyTravelFood,
        withdrawTravelDog,
        deployTravelDog,
        unlockTravelCard,
        getTravelCardHolders,
        getTravelCardQuota,
        getTravelCardInbox,
        giftTravelCard,
        requestTravelCard,
        claimTravelCardGift,
        agreeTravelCardRequest,
        settleIsPending,
        ACTIVITY_ID,
        ACTIVITY_GROUP_ID,
        ACTIVITY_BEGIN,
        ACTIVITY_END,
    };
}

module.exports = {
    createTravelService,
    settleIsPending,
    ACTIVITY_ID,
    ACTIVITY_GROUP_ID,
    ACTIVITY_BEGIN,
    ACTIVITY_END,
    PASS_TIER_COUNT,
    PASS_TIER_POINTS_STEP,
    OPERATE_UNLOCK_ADVANCED,
    OPERATE_CLAIM_TIERS,
};
