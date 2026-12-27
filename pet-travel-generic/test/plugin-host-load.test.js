/**
 * 插件宿主加载验证：用面板仓库真实的 plugin-host.js 扫描并加载 pet-travel，
 * 确认清单、前后端注册、自动化开关、前段入口都符合宿主规矩。
 *
 * 需要面板仓库在 ~/workspace/qq-farm-bot-cleanup（找不到时跳过本组测试）。
 * 不启动面板、不登录真实账号；worker 侧的 ctx 全部用 mock。
 */
'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const HOST_REPO = path.join(os.homedir(), 'workspace', 'qq-farm-bot-cleanup');
const PLUGIN_DIR = path.join(__dirname, '..');

function hostAvailable() {
    try {
        return fs.existsSync(path.join(HOST_REPO, 'core', 'src', 'plugins', 'plugin-host.js'));
    } catch { return false; }
}

describe('插件宿主加载（真实 plugin-host.js）', { skip: !hostAvailable() }, () => {
    const { createPluginHost } = require(path.join(HOST_REPO, 'core', 'src', 'plugins', 'plugin-host.js'));

    function makeHost(side) {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-travel-host-'));
        // 镜像宿主的目录结构（core/plugins/<slug>/ + core/src/...），
        // 这样插件 routes.js 里相对路径 require 的宿主 helper 才能解析。
        // 只拷那一个无依赖的 helper 文件，不动面板仓库本身。
        const pluginsDir = path.join(tmpDir, 'core', 'plugins');
        fs.mkdirSync(pluginsDir, { recursive: true });
        fs.cpSync(PLUGIN_DIR, path.join(pluginsDir, 'pet-travel-generic'), { recursive: true });
        const helperDir = path.join(tmpDir, 'core', 'src', 'controllers');
        fs.mkdirSync(helperDir, { recursive: true });
        fs.copyFileSync(
            path.join(HOST_REPO, 'core', 'src', 'controllers', 'admin-activity-route-helpers.js'),
            path.join(helperDir, 'admin-activity-route-helpers.js'),
        );
        const stateFile = path.join(tmpDir, 'plugin-state.json');
        return {
            tmpDir,
            host: createPluginHost({ pluginsDir, stateFile, side, log: () => {} }),
        };
    }

    it('main 侧：扫描到插件、加载成功、登记 provider 与 routes', () => {
        const { tmpDir, host } = makeHost('main');
        try {
            const scanned = host.scan();
            assert.equal(scanned.length, 1);
            assert.equal(scanned[0].slug, 'pet-travel-generic');
            assert.equal(scanned[0].manifest.name, '川蜀纪行·宠物旅行（通用版）');

            const record = host.load('pet-travel-generic', {
                host: {
                    callWorkerApi: async () => { throw new Error('测试不调 worker'); },
                    resolveAccountId: (ref) => String(ref || ''),
                },
            });
            assert.equal(record.status, 'loaded', `加载失败：${record.error}`);
            assert.ok(record.providers.has('pet-travel'), '应登记 provider');
            assert.equal(record.routeRegistrars.length, 1, '应登记一组路由');
            const provider = record.providers.get('pet-travel');
            for (const method of ['getPetTravelState', 'placePetTravelItem', 'claimPetTravelSettle', 'claimPetTravelLetter', 'claimPetTravelPass', 'buyPetTravelFood', 'unlockPetTravelCard']) {
                assert.equal(typeof provider[method], 'function', `provider 缺少方法 ${method}`);
            }
            // 路由注册：用一个假 app 收集路由，确认关键路由都挂上了。
            const routes = [];
            const fakeApp = {
                get: (p, h) => routes.push(['GET', p]),
                post: (p, h) => routes.push(['POST', p]),
            };
            record.routeRegistrars[0]({
                app: fakeApp,
                provider: { getStatus: () => ({ connection: { connected: true } }) },
                getAccountIdFromRequest: () => '1',
                canAccessAccount: () => true,
                sendProviderError: (res, err) => { throw err; },
            });
            const paths = routes.map(([m, p]) => `${m} ${p}`);
            assert.ok(paths.includes('GET /api/activity/pet-travel'));
            assert.ok(paths.includes('POST /api/activity/pet-travel/place'));
            assert.ok(paths.includes('POST /api/activity/pet-travel/settle/claim'));
            assert.ok(paths.includes('POST /api/activity/pet-travel/letter/claim'));
            assert.ok(paths.includes('POST /api/activity/pet-travel/pass/claim'));
            assert.ok(paths.includes('POST /api/activity/pet-travel/food/buy'));
            assert.ok(paths.includes('POST /api/activity/pet-travel/card/unlock'));
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('worker 侧：加载成功、登记 automation，api 覆盖全部 petTravel* 方法', () => {
        const { tmpDir, host } = makeHost('worker');
        try {
            const record = host.load('pet-travel-generic', {
                game: { getBag: async () => [], getBagItems: async () => [] },
                lock: async (name, fn) => fn(),
                scheduler: { setTimeoutTask: () => {}, setIntervalTask: () => {}, clear: () => {}, has: () => false },
                isReady: () => false,
                getAutomation: () => ({}),
                log: () => {},
            });
            assert.equal(record.status, 'loaded', `加载失败：${record.error}`);
            assert.ok(record.automations.has('pet-travel'), '应登记 automation');
            const automation = record.automations.get('pet-travel');
            for (const method of ['startSweepTimer', 'stopSweepTimer', 'dispose']) {
                assert.equal(typeof automation[method], 'function', `automation 缺少方法 ${method}`);
            }
            const api = automation.api;
            for (const method of [
                'petTravelGetState', 'petTravelGetMap', 'petTravelGetDiaries', 'petTravelGetPass',
                'petTravelClaimPass', 'petTravelUnlockPassAdvanced', 'petTravelPlace',
                'petTravelSendInvite', 'petTravelAcceptInvite', 'petTravelRefuseInvite',
                'petTravelClaimInitial', 'petTravelClaimLetter', 'petTravelClaimSettle',
                'petTravelBuyFood', 'petTravelWithdrawDog', 'petTravelDeployDog',
                'petTravelUnlockCard', 'petTravelGetCardHolders', 'petTravelGetCardQuota', 'petTravelRunTick',
            ]) {
                assert.equal(typeof api[method], 'function', `automation.api 缺少方法 ${method}`);
            }
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('list()：前端入口由宿主拼成 /plugins/pet-travel/frontend/plugin.js，自动化开关主关子开、付费与同游关', () => {
        const { tmpDir, host } = makeHost('main');
        try {
            const items = host.list();
            assert.equal(items.length, 1);
            const item = items[0];
            assert.equal(item.slug, 'pet-travel');
            assert.equal(item.domain, 'farm');
            assert.equal(item.frontend.entry, `/plugins/pet-travel/frontend/plugin.js?v=${item.version}`);
            assert.equal(item.frontend.css, `/plugins/pet-travel/frontend/plugin.css?v=${item.version}`);
            assert.equal(item.window.start, 1796954400);
            assert.equal(item.window.end, 1799510399);
            assert.ok(Array.isArray(item.automation));
            assert.equal(item.automation.length, 14);
            const defaults = Object.fromEntries(item.automation.map((sw) => [sw.key, sw.default]));
            assert.equal(defaults.travel_auto_enabled, false);
            assert.equal(defaults.travel_auto_buy_allow_coupon, false);
            assert.equal(defaults.travel_auto_buy_allow_diamond, false);
            assert.equal(defaults.travel_auto_invite, false);
            assert.equal(defaults.travel_auto_accept_invite, false);
            for (const key of [
                'travel_auto_claim_letter', 'travel_auto_claim_settle', 'travel_auto_claim_pass',
                'travel_auto_claim_initial', 'travel_auto_claim_card', 'travel_auto_start_trip',
                'travel_auto_guard_swap', 'travel_auto_buy_food', 'travel_auto_buy_allow_gold',
            ]) assert.equal(defaults[key], true, `开关 ${key} 默认应为开启`);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });
});
