/**
 * 节令日历插件 - 面板路由（只读）：经宿主插件机制以既有活动路由
 * 同款上下文注册，数据走 provider 上的宿主委托方法（实现随插件
 * 热重载切换）。无任何领取/答题写操作。
 */
const { getAuthorizedAccountId, requireConnectedAccount } = require('../../src/controllers/admin-activity-route-helpers');

function registerSolarCalendarRoutes({ app, provider, getAccountIdFromRequest, canAccessAccount, sendProviderError }) {
    app.get('/api/activity/solar-calendar', async (req, res) => {
        const accountId = getAuthorizedAccountId(req, res, { getAccountIdFromRequest, canAccessAccount });
        if (!accountId) return;
        try {
            if (!requireConnectedAccount(res, provider, accountId, '账号未运行')) return;
            res.json({ ok: true, data: await provider.getSolarCalendar(accountId) });
        } catch (error) { sendProviderError(res, error); }
    });
}

module.exports = { registerSolarCalendarRoutes };
