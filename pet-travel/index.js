/**
 * 川蜀纪行 · 宠物旅行活动插件入口。
 * 主进程侧（side=main）：登记 data-provider 数据函数与面板路由；
 * worker 侧（side=worker）：登记旅行自动化实例（tick/面板手动操作 API）。
 * 两边实现模块都在 register 时才 require，宿主热重载清缓存后重新执行
 * 本文件即完成换版，进程不重启。
 *
 * 注意：worker 的 api_call 分发需宿主 worker.js 加 petTravel* 转发 case
 *（见 host-patch/worker.js.snippet），否则面板调用会报 'Unknown method'。
 */
'use strict';

function register(ctx) {
    if (ctx.side === 'worker') {
        const { createTravelAutomation } = require('./automation');
        const automation = createTravelAutomation(ctx);
        ctx.registerAutomation('pet-travel', automation.automation);
        return {
            automation,
            unregister() {
                if (typeof automation.dispose === 'function') automation.dispose();
            },
        };
    }
    const { createPetTravelProvider } = require('./provider');
    const provider = createPetTravelProvider(ctx.host);
    ctx.provider('pet-travel', provider);
    ctx.routes(require('./routes').registerPetTravelRoutes);
    return {
        provider,
        unregister() {
            if (typeof provider.dispose === 'function') provider.dispose();
        },
    };
}

module.exports = { register };
