/** 琼酿换万金插件 - 主进程数据函数：委托 worker 侧 api。 */
'use strict';

function createProvider(deps) {
    const { callWorkerApi } = deps || {};
    if (typeof callWorkerApi !== 'function') throw new Error('琼酿插件需要宿主提供 callWorkerApi');
    const call = (accountId, method, ...args) => callWorkerApi(accountId, method, ...args);
    return {
        getQiongniangState: (accountId) => call(accountId, 'qiongniangGetState'),
        claimQiongniangSeed: (accountId) => call(accountId, 'qiongniangClaimSeed'),
        brewSellQiongniang: (accountId) => call(accountId, 'qiongniangBrewSell'),
        runQiongniangTick: (accountId) => call(accountId, 'qiongniangRunTick'),
    };
}

module.exports = { createProvider };
