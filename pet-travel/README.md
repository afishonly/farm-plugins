# 川蜀纪行 · 宠物旅行（pet-travel）

QQ 农场面板的活动插件：宠物旅行。活动 2026122501 / 组 2026122500，
有效期 2026-12-11 17:00 至 2027-01-09 23:59。

## 功能

- **出行**：宠物旅行状态 / 出发（选狗 + 行囊食物 + 玩具）/ 休息 / 守护（收回 / 启用看护）。
- **游历结算领取**：归家后结算待领时一键领取（基础 / 随机 / 事件 / 剩余道具奖励）。
- **游历日记**：出游归家后的日记本（服务端下发的富文本内容、奖励、天气、同游好友）。
- **明信片卡册**：40 张明信片（20 张事件卡 + 20 张城市卡）的收录状态，卡牌碎片解锁。
- **宠物来信领取**：旅行中寄回的信，一封一领。
- **文创藏品**：熊猫基地 6 件文创藏品的拥有状态与集齐奖励。
- **行囊食物购买**：10 种食物的商店购买（金币 / 钻石）。
- **同游**：发邀请 / 接受 / 拒绝（接受/拒绝的方法名尚未经抓包证实，见下）、同行名单。
- **战令**：川蜀纪行成长基金 40 档，一次领掉全部可领档（Operate 76）；进阶解锁（Operate 75，360 钻石）。

## 自动化（默认全关）

`plugin.json` 的 `automation` 声明 10 个开关，默认全部关闭，用户在面板里自己开：

| 开关 | 动作 |
| --- | --- |
| travel_auto_enabled | 宠物旅行自动化总开关 |
| travel_auto_claim_letter | 自动领取宠物来信 |
| travel_auto_claim_settle | 自动领取游历结算 |
| travel_auto_claim_pass | 自动领取川蜀纪行战令 |
| travel_auto_start_trip | 空闲时自动出发 |
| travel_auto_guard_swap | 高加点狗守护时先收回再出发 |
| travel_auto_buy_food | 出发缺食物时自动购买 |
| travel_auto_buy_allow_gold / coupon / diamond | 自动买食物允许用的货币 |

自动化每 10 分钟跑一轮（首跑延后 170 秒，相位与节令/神秘商人/稀有商店错开），
步间隔 800ms，整轮挂全局锁；只在服务端明确状态上发写请求，写完重读；
活动过期自动停跑。

## 安装到面板

1. 把本目录 `pet-travel/` 复制到面板仓库的 `core/plugins/pet-travel/`。
2. 宿主 worker 转发：面板 `core/src/core/worker.js` 的 `api_call` 分发目前只认
   硬编码的方法名，按 `host-patch/worker.js.snippet` 加三处（取 automation
   的 helper、petTravel* 转发 case、就绪时启动扫尾定时器）。不加这一步时，
   插件能被宿主扫描加载，但面板调用旅行接口会报 `Unknown method`。
3. 重启面板（或在插件管理页重载插件），活动页出现「川蜀纪行·宠物旅行」即装好。

## 协议（自包含，不依赖宿主注册）

- `proto/travel.proto`：TravelService 协议，字段号全部来自 2026-12-11
  WebSocket 抓包反解（GetTravelInfo / PlaceItem / SendInvite / ClaimLetter /
  ClaimSettle / BuyGoods / GetDiaries / ListSentInvites / ListReceivedInvites 等）。
- `proto/cardbook.proto`：CardBookService 协议（GetCardBook / GetDailyQuota /
  GetFriendCardCounts / UnlockCardByFragment）。
- `travel-client.js`：用插件自带的 proto + protobufjs 编解码，经宿主
  `sendMsgAsync` 发包（服务名/方法名直接写进 GateMessage，不依赖宿主的
  proto 注册）。注意：protobufjs 加载时必须 `keepCase: true`，
  否则 snake_case 字段会被静默丢掉；protobufjs 会省略默认 0/"" 字段，
  编出来的包比官方客户端抓包短几字节，语义相同。
- `data/travel-2026122501.json`：活动数据（11 城 / 40 明信片 / 10 食物 /
  5 玩具 / 6 狗 / 31 事件 / 20 信件 / 6 文创 / 30 等级 / 19 技能）。

## 没抄 / 未证实的部分

- **接受 / 拒绝同游邀请的方法名**：尚未经抓包证实，按 SendInvite 类比假定为
  `AcceptInvite` / `RefuseInvite`（uid 同为 bytes varint 编码）。服务端会直接
  返回错误原文；若服务端无此方法，请按实际抓包修正，不要静默改成别的动作。
- **Operate 101**：语义未知，未抄。
- **GetMap 参数**：抓包里是空请求、空回包，参数未知；本插件只做空请求调用。
- **明信片「已收录」的专用接口**：没有，改用卡册（GetCardBook）+ 背包并集判定。
- **战令读取**：经宿主 activity 服务的 List 读档位；若宿主 List 返回结构与预期
  不符，`getTravelPass` 会返回空档位列表（领取仍可走 Operate 76）。
- **战令进阶解锁（Operate 75，360 钻石）**：只在用户手动点「解锁进阶」时调用，
  自动化不做。

## 目录

```
pet-travel/
├── plugin.json              清单（id/name/窗口/开关/前端入口）
├── index.js                 register(ctx)：main→provider+routes，worker→automation
├── provider.js              main 侧：经 callWorkerApi 委托给 worker
├── routes.js                main 侧：/api/activity/pet-travel/* 路由
├── service.js               worker 侧：旅行服务（状态归一化 + 全部动作）
├── travel-client.js         worker 侧：协议客户端（proto 编解码 + 发包）
├── automation.js            worker 侧：自动化 tick + api 对象 + 开关
├── proto/travel.proto       TravelService 协议
├── proto/cardbook.proto     CardBookService 协议
├── data/travel-2026122501.json  活动数据
├── frontend/plugin.js       前端（自包含 ES 模块，mount(el)，原生 JS）
├── frontend/plugin.css
├── host-patch/worker.js.snippet  宿主 worker.js 需加的三处转发
└── test/                    固定夹具测试（不连真实服务端）
```

## 测试

在仓库根目录跑 `npm test`（node --test）：

- `test/pet-travel.test.js`：协议编解码往返（抓包实测值）、结算待领判定、
  活动有效期、服务层状态归一化、自动化决策、一轮自动化。
- `test/plugin-host-load.test.js`：用面板仓库真实的 plugin-host.js 扫描加载
  （main/worker 两侧、清单、前端入口、开关默认值）。

不要用真实账号登录、不要调真实服务端做验证。真实账号与真实活动数据的
人工验收仍需用户在面板上操作。
