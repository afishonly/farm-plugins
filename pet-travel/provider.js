/**
 * 川蜀纪行 · 宠物旅行插件 - 主进程数据函数。
 *
 * 只做委托：把面板的调用经宿主 callWorkerApi 转给 worker 侧的旅行自动化
 * api（automation.js 的 api 对象）。worker 的 api_call 分发需宿主
 * worker.js 加 petTravel* 转发 case（见 host-patch/worker.js.snippet），
 * 未加时这里会收到 'Unknown method'。
 *
 * host 由宿主注入：{ callWorkerApi, resolveAccountId, ... }。
 */
'use strict';

function createPetTravelProvider(deps) {
    const { callWorkerApi } = deps || {};
    if (typeof callWorkerApi !== 'function') throw new Error('宠物旅行插件需要宿主提供 callWorkerApi');

    function call(accountId, method, ...args) {
        return callWorkerApi(accountId, method, ...args);
    }

    return {
        // 旅行状态（归一化 DTO，供活动页首屏与各标签页消费）。
        getPetTravelState: (accountId) => call(accountId, 'petTravelGetState'),
        getPetTravelMap: (accountId) => call(accountId, 'petTravelGetMap'),
        getPetTravelDiaries: (accountId) => call(accountId, 'petTravelGetDiaries'),
        getPetTravelPass: (accountId) => call(accountId, 'petTravelGetPass'),
        // 出发：foodId / toyId / dogId；同游出发再带 companionUid + inviteCode。
        placePetTravelItem: (accountId, input) => call(accountId, 'petTravelPlace', input || {}),
        sendPetTravelInvite: (accountId, uid) => call(accountId, 'petTravelSendInvite', uid),
        acceptPetTravelInvite: (accountId, uid) => call(accountId, 'petTravelAcceptInvite', uid),
        refusePetTravelInvite: (accountId, uid) => call(accountId, 'petTravelRefuseInvite', uid),
        claimPetTravelInitialItem: (accountId) => call(accountId, 'petTravelClaimInitial'),
        claimPetTravelLetter: (accountId) => call(accountId, 'petTravelClaimLetter'),
        claimPetTravelSettle: (accountId) => call(accountId, 'petTravelClaimSettle'),
        claimPetTravelPass: (accountId) => call(accountId, 'petTravelClaimPass'),
        unlockPetTravelPassAdvanced: (accountId) => call(accountId, 'petTravelUnlockPassAdvanced'),
        buyPetTravelFood: (accountId, goodsId, count) => call(accountId, 'petTravelBuyFood', goodsId, count),
        withdrawPetTravelDog: (accountId) => call(accountId, 'petTravelWithdrawDog'),
        deployPetTravelDog: (accountId, dogId) => call(accountId, 'petTravelDeployDog', dogId),
        unlockPetTravelCard: (accountId, cardId) => call(accountId, 'petTravelUnlockCard', cardId),
        getPetTravelCardHolders: (accountId, cardId) => call(accountId, 'petTravelGetCardHolders', cardId),
        getPetTravelCardQuota: (accountId) => call(accountId, 'petTravelGetCardQuota'),
        getPetTravelCardInbox: (accountId) => call(accountId, 'petTravelGetCardInbox'),
        giftPetTravelCard: (accountId, uid, cardId) => call(accountId, 'petTravelGiftCard', uid, cardId),
        requestPetTravelCard: (accountId, uid, cardId) => call(accountId, 'petTravelRequestCard', uid, cardId),
        claimPetTravelCardGift: (accountId, message) => call(accountId, 'petTravelClaimCardGift', message),
        agreePetTravelCardRequest: (accountId, message) => call(accountId, 'petTravelAgreeCardRequest', message),
        // 手动跑一轮自动化（面板「立即执行」用，开关状态仍以自动化配置为准）。
        claimPetTravelBookProgress: (accountId, target) => call(accountId, 'petTravelClaimBookProgress', target),
        activatePetTravelCollection: (accountId, id) => call(accountId, 'petTravelActivateCollection', id),
        claimPetTravelCollectionScore: (accountId) => call(accountId, 'petTravelClaimCollectionScore'),
        upgradePetTravelCollection: (accountId, id) => call(accountId, 'petTravelUpgradeCollection', id),
        setPetTravelCollectionDisplay: (accountId, id, displayed) => call(accountId, 'petTravelSetCollectionDisplay', id, displayed),
        runPetTravelTick: (accountId) => call(accountId, 'petTravelRunTick'),
    };
}

module.exports = { createPetTravelProvider };
