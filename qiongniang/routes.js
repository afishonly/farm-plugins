/** 琼酿换万金插件 - 面板路由。 */
'use strict';

const { getAuthorizedAccountId, requireConnectedAccount } = require('../../src/controllers/admin-activity-route-helpers');

function registerRoutes({ app, provider, getAccountIdFromRequest, canAccessAccount, sendProviderError }) {
    const withAccount = (handler) => async (req, res) => {
        const accountId = getAuthorizedAccountId(req, res, { getAccountIdFromRequest, canAccessAccount });
        if (!accountId) return;
        try {
            if (!requireConnectedAccount(res, provider, accountId, '账号未运行')) return;
            const data = await handler(accountId, req);
            res.json({ ok: true, data });
        } catch (error) { sendProviderError(res, error); }
    };

    app.get('/api/activity/qiongniang', withAccount((accountId) => provider.getQiongniangState(accountId)));
    app.post('/api/activity/qiongniang/seed/claim', withAccount((accountId) => provider.claimQiongniangSeed(accountId)));
    app.post('/api/activity/qiongniang/brew-sell', withAccount((accountId) => provider.brewSellQiongniang(accountId)));
    app.post('/api/activity/qiongniang/tick', withAccount((accountId) => provider.runQiongniangTick(accountId)));
}

module.exports = { registerRoutes };
