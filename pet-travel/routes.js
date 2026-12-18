/**
 * 川蜀纪行 · 宠物旅行插件 - 面板路由。
 * 经宿主插件机制以既有活动路由同款上下文注册，处理函数只调用
 * provider 的同名方法（实现随插件热重载切换）。
 * 写操作（出发/领取/购买/解锁）与自动化共用 worker 侧同一套服务与前置校验。
 */
'use strict';

const { getAuthorizedAccountId, requireConnectedAccount } = require('../../src/controllers/admin-activity-route-helpers');

function registerPetTravelRoutes({ app, provider, getAccountIdFromRequest, canAccessAccount, sendProviderError }) {
    const withAccount = (handler) => async (req, res) => {
        const accountId = getAuthorizedAccountId(req, res, { getAccountIdFromRequest, canAccessAccount });
        if (!accountId) return;
        try {
            if (!requireConnectedAccount(res, provider, accountId, '账号未运行')) return;
            const data = await handler(accountId, req);
            res.json({ ok: true, data });
        } catch (error) { sendProviderError(res, error); }
    };

    // 只读：旅行状态 / 地图 / 日记 / 战令。
    app.get('/api/activity/pet-travel', withAccount((accountId) => provider.getPetTravelState(accountId)));
    app.get('/api/activity/pet-travel/map', withAccount((accountId) => provider.getPetTravelMap(accountId)));
    app.get('/api/activity/pet-travel/diaries', withAccount((accountId) => provider.getPetTravelDiaries(accountId)));
    app.get('/api/activity/pet-travel/pass', withAccount((accountId) => provider.getPetTravelPass(accountId)));
    app.get('/api/activity/pet-travel/card/quota', withAccount((accountId) => provider.getPetTravelCardQuota(accountId)));
    app.get('/api/activity/pet-travel/card/holders', withAccount((accountId, req) => provider.getPetTravelCardHolders(accountId, req.query && req.query.cardId)));

    // 出发：foodId / toyId / dogId 缺省用配置默认值，foodCount 可多份（每份叠加时长）。
    // 同游出发（接受邀请）再带 companionUid + companionFlag=1 + inviteCode
    //（抓包 field 4/5/6，接受邀请没有单独方法，带同游字段出发即上车）。
    app.post('/api/activity/pet-travel/place', withAccount((accountId, req) => provider.placePetTravelItem(accountId, {
        foodId: req.body && req.body.foodId,
        foodCount: req.body && req.body.foodCount,
        toyId: req.body && req.body.toyId,
        toyCount: req.body && req.body.toyCount,
        dogId: req.body && req.body.dogId,
        companionUid: req.body && req.body.companionUid,
        companionFlag: req.body && req.body.companionFlag,
        inviteCode: req.body && req.body.inviteCode,
    })));

    // 邀请好友同游：uid 必填（好友 uid 数字串）。
    app.post('/api/activity/pet-travel/invite/send', withAccount((accountId, req) => provider.sendPetTravelInvite(accountId, req.body && req.body.uid)));

    // 领取初始物品。
    app.post('/api/activity/pet-travel/initial/claim', withAccount((accountId) => provider.claimPetTravelInitialItem(accountId)));
    // 领取宠物寄回的信（TravelService.ClaimLetter，请求 {letter_state:1}），回包是奖励道具。
    app.post('/api/activity/pet-travel/letter/claim', withAccount((accountId) => provider.claimPetTravelLetter(accountId)));
    // 领取游历结算（TravelService.ClaimSettle，空请求，回包全量 TravelData）。
    app.post('/api/activity/pet-travel/settle/claim', withAccount((accountId) => provider.claimPetTravelSettle(accountId)));
    // 领取川蜀纪行战令（Operate 76，一次领掉全部可领档）。
    app.post('/api/activity/pet-travel/pass/claim', withAccount((accountId) => provider.claimPetTravelPass(accountId)));
    // 解锁战令进阶（Operate 75，360 钻石）。
    app.post('/api/activity/pet-travel/pass/unlock-advanced', withAccount((accountId) => provider.unlockPetTravelPassAdvanced(accountId)));
    // 行囊食物购买（TravelService.BuyGoods）：{goodsId, count}，count 是份数。
    app.post('/api/activity/pet-travel/food/buy', withAccount((accountId, req) => provider.buyPetTravelFood(accountId, req.body && req.body.goodsId, req.body && req.body.count)));
    // 收回守护中的宠物犬（DogService.WithdrawDog，请求体为空），收回后才能出游。
    app.post('/api/activity/pet-travel/dog/withdraw', withAccount((accountId) => provider.withdrawPetTravelDog(accountId)));
    // 启用看护（DogService.DeployDog，请求 {dog_id}）。
    app.post('/api/activity/pet-travel/dog/deploy', withAccount((accountId, req) => provider.deployPetTravelDog(accountId, req.body && req.body.dogId)));
    // 用卡牌碎片解锁明信片（CardBookService.UnlockCardByFragment，请求 {card_id}）。
    // 碎片不足时服务端回 1000019「卡牌碎片·川蜀不足」，错误原文直接透给前端。
    app.post('/api/activity/pet-travel/card/unlock', withAccount((accountId, req) => provider.unlockPetTravelCard(accountId, req.body && req.body.cardId)));
    app.get('/api/activity/pet-travel/card/inbox', withAccount((accountId) => provider.getPetTravelCardInbox(accountId)));
    app.post('/api/activity/pet-travel/card/gift', withAccount((accountId, req) => provider.giftPetTravelCard(accountId, req.body && req.body.uid, req.body && req.body.cardId)));
    app.post('/api/activity/pet-travel/card/request', withAccount((accountId, req) => provider.requestPetTravelCard(accountId, req.body && req.body.uid, req.body && req.body.cardId)));
    app.post('/api/activity/pet-travel/card/claim', withAccount((accountId, req) => provider.claimPetTravelCardGift(accountId, req.body && req.body.message)));
    app.post('/api/activity/pet-travel/card/agree', withAccount((accountId, req) => provider.agreePetTravelCardRequest(accountId, req.body && req.body.message)));
    // 图鉴进度奖励手动领取：{target} 档位 5/10/20/30/40。
    app.post('/api/activity/pet-travel/book-progress/claim', withAccount((accountId, req) => provider.claimPetTravelBookProgress(accountId, req.body && req.body.target)));
    // 文创藏品激活（0→1 星）/ 升星 / 展示：{collectionId}，展示再带 displayed。
    // 藏品评分达标奖励手动领取（一次打包所有达标档，幂等）。
    app.post('/api/activity/pet-travel/collection/claim-score', withAccount((accountId) => provider.claimPetTravelCollectionScore(accountId)));
    app.post('/api/activity/pet-travel/collection/activate', withAccount((accountId, req) => provider.activatePetTravelCollection(accountId, req.body && req.body.collectionId)));
    app.post('/api/activity/pet-travel/collection/upgrade', withAccount((accountId, req) => provider.upgradePetTravelCollection(accountId, req.body && req.body.collectionId)));
    app.post('/api/activity/pet-travel/collection/display', withAccount((accountId, req) => provider.setPetTravelCollectionDisplay(accountId, req.body && req.body.collectionId, req.body && req.body.displayed)));
    // 手动跑一轮自动化。
    app.post('/api/activity/pet-travel/tick', withAccount((accountId) => provider.runPetTravelTick(accountId)));
}

module.exports = { registerPetTravelRoutes };
