# 农场插件

QQ 农场面板的活动插件合集。每个插件对应一个游戏活动，目录按活动命名，
直接复制到面板仓库的 `core/plugins/` 下即可被插件宿主识别和加载。

## 插件列表

| 插件 | 目录 | 说明 |
| --- | --- | --- |
| 川蜀纪行·宠物旅行 | `pet-travel/` | 宠物旅行：出发 / 结算 / 日记 / 明信片 / 来信 / 战令 / 同游 |

## 安装到面板

1. 把插件目录（例如 `pet-travel/`）复制到面板仓库的 `core/plugins/` 下：
   `core/plugins/pet-travel/`。
2. 插件首次加载需要宿主 worker 转发插件的 worker 方法（面板 `core/src/core/worker.js`
   的 `api_call` 分发目前只认硬编码的方法名）。按 `pet-travel/host-patch/worker.js.snippet`
   里给出的 case 块加到 `worker.js` 的 switch 里（约 15 行，复制粘贴即可）。
   不加这一步时，插件能被宿主扫描加载，但面板调用旅行接口会报 `Unknown method`。
3. 主 provider 还要显式委托插件的方法（面板 `core/src/runtime/data-provider.js`
   只显式挂了 solar-calendar / sweet-potato 的方法）。按
   `pet-travel/host-patch/data-provider.js.snippet` 加两处：`petTravelMethod`
   委托函数 + 主 provider 对象上挂 20 个 `getPetTravel*` / `place*` / `claim*`
   方法。不加这一步时，活动页会报 `provider.getPetTravelState is not a function`。
4. 重启面板（或在插件管理页重载插件），在活动页看到「川蜀纪行·宠物旅行」即装好。

> 插件自包含：协议（proto）、活动数据、服务、自动化、前端都在插件目录里，
> 只改面板两处宿主接线：`worker.js` 的转发 case 和 `data-provider.js` 的委托。

## 自动化开关

插件的自动化开关默认全部关闭，用户在面板里自己开启。开关在 `plugin.json` 的
`automation` 里声明：领信 / 领结算 / 领战令 / 自动出发 / 换岗守护 /
自动买食物 / 允许金币 / 允许点券 / 允许钻石。

活动有明确的有效期（见各插件 `plugin.json` 的 `window`），过期后自动化
自动停跑，开关状态由宿主按活动有效期管理。

## 开发与验证

- 插件不依赖真实账号做测试：`pet-travel/test/` 里是固定夹具测试
  （协议编解码往返、状态归一化、时间边界、自动化决策），用 `node --test` 跑。
- 不要用真实账号登录、不要调真实服务端做验证。
