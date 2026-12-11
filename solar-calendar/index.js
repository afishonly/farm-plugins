/**
 * 节令日历活动插件入口。
 * 主进程侧（side=main）：登记 data-provider 数据函数与面板只读路由；
 * worker 侧无自动化（节令答题/领取自动化在宿主 worker 内已有），
 * 不登记任何实例。
 */
function register(ctx) {
    if (ctx.side !== 'main') return {};
    const { createSolarCalendarProvider } = require('./provider');
    const provider = createSolarCalendarProvider(ctx.host);
    ctx.provider('solar-calendar', provider);
    ctx.routes(require('./routes').registerSolarCalendarRoutes);
    return { provider };
}

module.exports = { register };
