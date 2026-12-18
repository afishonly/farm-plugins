/**
 * 琼酿换万金活动插件入口。
 * 主进程侧：登记 provider 与面板路由；worker 侧：登记自动化实例
 * （10 分钟一轮领种子/酿造出售 + 面板手动操作 api，通用转发）。
 */
'use strict';

function register(ctx) {
    if (ctx.side === 'worker') {
        const { createAutomation } = require('./service');
        const automation = createAutomation(ctx);
        ctx.registerAutomation('qiongniang', automation.automation);
        return {
            automation,
            unregister() {
                if (typeof automation.dispose === 'function') automation.dispose();
            },
        };
    }
    const { createProvider } = require('./provider');
    const provider = createProvider(ctx.host);
    ctx.provider('qiongniang', provider);
    ctx.routes(require('./routes').registerRoutes);
    return { provider };
}

module.exports = { register };
