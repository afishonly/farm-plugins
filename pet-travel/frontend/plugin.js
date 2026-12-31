/**
 * 川蜀纪行 · 宠物旅行插件前端（自包含 ES 模块，无构建步骤）。
 * 宿主 PluginPanelHost 动态 import 本文件后调 mount(el)；返回 { unmount }。
 * 图片为官方 CDN 直链（extraRes@b14d0 实拉核对：地图底图/明信片 40 张/
 * 文创藏品/狗头像/食物玩具/纪念册头图），不进插件包。
 */

const ASSETS = {"map": "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3c/3c750615-d3fb-461c-a577-0d5b76095078.4cf3a.png", "recordTop": "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/d6/d6b691f9-8733-44e3-93c9-59faac51b547.6120c.png", "recordBg": "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/36/360ce3d6-1d3e-4b7f-815a-dc7b72e2338f.9d058.png", "diaryBg": "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/44/44263475-ddb4-4ab2-bb86-0b22b68ad487.ae9c5.png", "cardChip": "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7d/7d169785-e5ff-4429-a8e3-7004c3c7fc3d.4ddcc.png", "rarityBg": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/62/62cf1a0f-a3ed-4d5e-83f4-3d19706c190e.edcb4.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/73/73d4ee8a-6e2c-4e87-a7df-de180b42d306.6808f.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a5/a51ac20a-0cfb-4fe8-bb0c-543092523bf5.93d78.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/f2/f229ee00-72b4-4b10-9cdc-69f6da799b81.a3f59.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/ac/ac0de51e-aa18-4848-a714-2867262245db.61c37.png"], "rewardDisplay": "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/01/01525f39-62fe-497d-a14a-197a6ddd29e6.5971f.png", "cards": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/88/8830d0f7-4b9e-4e24-868b-3dad762cc92a.b19fc.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/84/84394e33-a748-4b01-b4be-a247de7de9de.248a8.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/51/513b1e70-c61c-4e4a-b359-ce7849ad2bce.5e8d8.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7b/7b1ab248-35cf-4b76-9227-80ecb7cfb12b.25c9f.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/9f/9f433274-593d-40a6-aa42-1bce5a510567.31f38.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/93/93c68891-a00f-442e-9b06-21ea15634595.8e4cb.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/87/87a60ad8-dc94-4252-b3c8-94e7b1868840.23476.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/71/71f20ca6-c656-4339-a015-cd9c6dbbf2ed.78500.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/37/373c95eb-5deb-4761-9437-ba6a3405dbe6.e197f.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/ea/ea2d9bea-d064-43f4-87c5-d06fccb9d6ad.79366.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/67/679993ea-57ea-41a1-bbba-4104b16e16f8.09050.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/34/34f0980c-d456-4f36-9931-c6b9efc79655.58f42.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3d/3d248b22-9b8c-4f5a-b0b2-3efe41b8ec8e.c6764.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/84/84bbb784-cd5a-440e-a674-fe287d9c0088.0e037.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/dd/dd767521-0b5c-4831-85b2-94194c79135f.267e9.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/8b/8b2ef89c-6868-4492-bc75-aff2c5722c55.5a9d2.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/39/394d479f-3076-4e7d-9a61-021197edadec.c39ba.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/f9/f9486c2c-5da0-44d8-be0c-aa123436b29c.e4912.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/da/dae73811-82ac-4937-a1f9-f612a5e7f131.8dae7.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/59/59ac9bdf-9db4-472d-bff1-d4335a9a50ae.77ab1.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/df/dfdd0788-20e8-4a3c-bb39-91151860daa1.2f808.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/02/0231d062-0ce1-4c9e-b72e-6cb0563daa9c.98bea.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7d/7d645ca0-216d-4159-82e9-e98ad8276e7d.b3046.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/d9/d9d94fe9-5d98-44f4-b4b6-4cf5bf9eec9d.54779.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/03/0384aef1-48ab-462f-b98a-39bb87d1d3ea.8f3bd.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/fa/fa116925-0446-4a44-85aa-2d648459afad.90d34.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/2f/2ff99c80-943c-4767-af84-94b66e450c91.538a7.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/03/031d9c63-ac39-406b-bf95-5f107cfadb65.0effb.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/27/270dee57-d830-4a64-84df-aaa2bfcc8bde.35334.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/47/47ca2f0c-96fa-4485-a83d-5d7ae4c03e83.5b402.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/fa/fa792feb-c9be-42c0-bd8c-8a467cc19a15.7c387.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3d/3dc8d8e2-b3d1-4a69-be1e-63c8210e04b4.455a8.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/9a/9a4b97eb-c771-4d2d-b848-21297efbf020.72854.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3a/3a5560ac-c18a-4822-b84c-8a9e33093c9f.b723e.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/73/735973dd-a387-43eb-96cc-8b1be958bc2c.f0ae7.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/88/8809a436-fac8-4878-8bbb-5ef59708a06e.4e6b5.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/75/75c908f0-f32f-4d62-b76b-ba2af4d5a243.3b8ee.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/41/4132660f-2c60-481c-84b4-4a68ac0abf5c.d0385.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/f5/f52eb0af-38d4-4acb-8e51-dd34fa7c0009.a2a10.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/5d/5d54c978-119c-4c8a-8062-cdfacf37c12a.5fbd3.png"], "collect": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7a/7a276b11-86e0-464f-9de9-cb057cf150ed.1d0b7.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/2f/2fb51799-139c-4edb-82a8-c2141bc6478f.343f2.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/0c/0c9d71b4-bae3-461e-a0fd-9bc54b0adec2.905d5.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/ab/abe621fc-f26c-4554-800b-e95f49022f41.57c74.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/29/29fd5761-5842-4ca4-84a6-e914f7cd8d0a.6ca8a.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/9c/9c1dd924-2f0b-4b65-8ea1-0585203cedcb.494d4.png"], "dogs": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/fa/faeebebd-42a9-4bfe-a57d-1b9a97f91948.40cd9.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/63/63c4bdbf-bd2b-49eb-aa93-70cd3b994841.2ae82.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/8b/8b3468d0-0943-4fdc-9a51-0e1c92743338.2ba78.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/70/70eba67d-d16f-416b-9d44-e55ba996174e.be5ec.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a1/a19674ce-8876-4c15-ab9f-ba8bf51d703e.ed99f.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/c9/c9978152-4108-4335-bebf-e096229c6344.460ac.png"], "foods": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/fe/fee5315e-b750-4041-8f1d-a6a8f4f30dc2.69e68.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/63/639cb998-d17f-4655-a1d0-fc958daaf2e7.968d3.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/5c/5c537ce6-cde3-4c90-9d77-809d2518d713.1d893.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/23/23145629-8131-4b08-8e6f-e0bcf007799b.9227d.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3d/3d4081ed-6002-42df-9a02-b70c4bf6d006.a9a0c.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/39/390bb963-51c4-4d43-ac03-ed2df0a6cb69.7d4b0.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/c7/c7b1dcd3-a8f5-4149-80f5-0a28aa323b4f.2ba40.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/5a/5aad2c07-7333-4ee3-9bdc-d7e3b2dedf9e.7878e.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/fa/fa6e8b4f-dfd3-445e-8985-e94ab2b6a870.63ce0.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/68/68ba318c-b164-42e3-bf75-94ab1637a9b5.92fab.png"], "toys": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/76/76bff211-9aad-4caa-a4c8-413cf7c9f328.7d649.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/99/999ed022-2ab7-4940-a713-cf11d028c331.e6e50.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/da/da87918e-00c2-4b20-872a-80a7121a299d.23c91.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/78/784fa7f9-c95e-4006-bfb7-90bb46f30b55.fa00b.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3b/3bf7c27e-59c3-46d4-bf5f-f69c97e27391.a54e5.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/72/72fa2ca5-e925-4317-a044-1acb57f6a7af.a798a.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/d9/d9860551-d045-4cc5-8c71-88cadcf29495.09d4e.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a9/a9c609bb-6106-409e-b92a-05fb648bdd37.ae411.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/64/6497f86e-6d61-4c10-b5b4-718efd3e7d45.bc868.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/f4/f4d8f03f-f42d-4765-b37a-415da29cd7b9.ec763.png"], "cities": ["https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a2/a2743093-3780-4ce3-8877-2299e08b5543.4515a.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/1b/1bd4f958-b569-47cc-9d8c-4e769a067ea9.d41ba.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/5e/5e310859-75b5-4cc3-a076-772620bcaca1.a002b.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7e/7e06bbff-ccce-4834-b3d4-527850d3c919.332ae.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/8b/8ba9abf1-9e9c-458f-978d-530322d99bcd.2e0b0.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/ce/cee8858e-6e7c-43e1-b751-da9b80bfa4ee.d45bb.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3a/3a079824-1b65-45cd-ab08-6282307bea7d.d3c71.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a3/a3458310-085d-47b0-b35e-6b218b18a302.f7196.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/58/58e353eb-9bcb-4ad2-898c-239ee3e1987f.39829.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/3a/3a00d356-91fc-49ed-bfa0-e488d0ad922a.6eb28.png", "https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/76/7692ec88-4959-45c2-b7d3-1e4142977a70.0913c.png"]};
const COUPON_ICON = '/game-config/resource-icons/coupon.png';
// 日记奖励物品图标（按物品 id）：货币/探险经验等为 extraRes@b14d0 官方 CDN 直链
// （icon_res 以官方 ItemInfo 为准，逐个实拉 200 并目视核对）；沙漏/钢材/斧子/木材
// 在 mcRes 包、种子在 plant 包，extraRes 清单无此路径，用宿主已同步的官方图
// （同 COUPON_ICON 先例，farm1 实查 200）。
const ITEM_ICONS = {
  '1001': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/65/65088be3-d53f-46f9-a25d-d3d91b311959.b8ce8.png', // 金币 golds
  '1002': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/bd/bd489f54-172c-44da-987a-f34588edb87c.5c483.png', // 点券 star
  '1004': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/ff/ff3c1c6f-3de4-4ed9-ae71-859d0cd73e53.8c006.png', // 钻石 icon_diamond
  '1005': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a5/a5bc02d5-5755-4055-bdf4-ca89f12b5dcf.a94e4.png', // 金豆豆 goldenBean
  '1006': '/game-config/seed_images_named/1006.png', // 沙漏
  '1009': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/a4/a4cceaf6-d322-48b2-be7c-5e740052027d.ac859.png', // 纪行之证 icon_petTravel_battleCost
  '1010': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7d/7d169785-e5ff-4429-a8e3-7004c3c7fc3d.4ddcc.png', // 卡牌碎片·川蜀 icon_petTravel_cardChip
  '1019': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/7d/7d219c40-b76f-49f7-b0f1-cc485850200c.43498.png', // 游记积分 icon_saijiExp
  '1103': 'https://cdn-resource.nqf.qq.com/release/remote/extraRes/native/2d/2d11271b-cb5a-4aee-b990-46c78722ed70.5b9c1.png', // 探险经验 icon_petTravel_exp
  '7005': '/game-config/seed_images_named/7005.png', // 钢材
  '7006': '/game-config/seed_images_named/7006.png', // 斧子
  '7007': '/game-config/seed_images_named/7007.png', // 木材
  '22990': '/game-config/seed_images_named/22990.png', // 儿菜种子
  '26024': '/game-config/seed_images_named/26024.png', // 木芙蓉种子
  '29007': '/game-config/seed_images_named/29007.png', // 珙桐种子
};
// 城市在官方地图底图上的点位（百分比，按底图地形标定）。
const CITY_POS = {
  '成都': [34, 44], '都江堰': [27, 40], '自贡': [44, 62], '宜宾': [50, 66],
  '广元': [46, 30], '南充': [58, 42], '绵阳': [42, 35], '康定': [24, 52],
  '稻城': [22, 62], '攀枝花': [34, 79], '熊猫基地': [31, 36],
};
const DEPART_DOGS = [
  ['', '比熊犬'], ['guard', '护主犬'], ['shepherd', '牧羊犬'], ['spot', '斑点狗'],
  ['corgi', '柯基'], ['rural', '田园犬'], ['any', '任意狗'],
];
const PREF_DOGS = ['柯基', '斑点狗', '牧羊犬', '田园犬', '比熊犬', '护主犬'];

function readStorage(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null || raw === '') return '';
    try { return JSON.parse(raw); } catch { return raw; }
  } catch { return ''; }
}

function toast(message, type) {
  try {
    window.dispatchEvent(new CustomEvent('farmbot:plugin-toast', { detail: { message, type: type || 'info' } }));
  } catch { /* 桥未就绪时静默 */ }
}

function fmtTime(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts) * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function fmtDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}时${m}分`;
  return `${m}分`;
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// 日记是服务端下发的富文本（<b> / <color=#…>），只放行这两个标签，其余转义。
function renderDiaryContent(html) {
  const text = String(html || '');
  const withPlaceholders = text
    .replace(/<b>/gi, '').replace(/<\/b>/gi, '')
    .replace(/<color\s*=\s*"?#([0-9a-fA-F]{6})"?\s*>/gi, '$1')
    .replace(/#?([0-9a-fA-F]{6})/g, '$1')
    .replace(/<\/color>/gi, '');
  const escaped = esc(withPlaceholders);
  return escaped
    .replace(//g, '<b>').replace(//g, '</b>')
    .replace(/([0-9a-fA-F]{6})/g, '<span style="color:#$1">')
    .replace(//g, '</span>')
    .replace(/[-]/g, '');
}

function img(src, cls, alt) {
  return src ? `<img class="${cls || ''}" src="${esc(src)}" alt="${esc(alt || '')}" onerror="this.style.display='none'">` : '';
}

function mount(el) {
  let disposed = false;
  let state = null;
  let pass = null;
  let loading = false;
  let refreshTimer = null;
  let activeTab = 'trip';
  let cardsSubTab = 'cards';
  let moreOpen = false;
  let selectedDogId = '';
  let selectedFoodId = '';
  let selectedToyId = '';
  let actionBusy = '';
  let companionConfig = { role: 'none', targetUid: '', whitelist: '', departDog: '', dogPref: '', departFirst: false };
  let companionLoaded = false;
  let companionEditing = false;

  const accountId = () => String(readStorage('current_account_id') || '');
  const token = () => String(readStorage('admin_token') || '');

  async function callApi(path, options) {
    const headers = { 'Content-Type': 'application/json' };
    const acc = accountId();
    if (acc) headers['x-account-id'] = acc;
    const tk = token();
    if (tk) headers['x-admin-token'] = tk;
    const res = await fetch(path, { ...(options || {}), headers });
    let body = null;
    try { body = await res.json(); } catch { /* 非 JSON 时按失败处理 */ }
    if (!res.ok || !body || body.ok === false) {
      throw new Error((body && (body.error || body.message)) || `请求失败 ${res.status}`);
    }
    return body.data;
  }

  function stopPolling() {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
  }
  function startPolling() {
    stopPolling();
    if (document.hidden) return;
    if (state && !state.active) return;
    refreshTimer = setInterval(() => { void refresh(false); }, 30000);
  }

  async function refresh(showLoading) {
    if (disposed || loading) return;
    if (!accountId()) { render(); return; }
    loading = true;
    if (showLoading !== false) render();
    try {
      const [s, p] = await Promise.all([
        callApi('/api/activity/pet-travel'),
        callApi('/api/activity/pet-travel/pass').catch(() => null),
      ]);
      if (disposed) return;
      state = s;
      pass = p;
      if (!companionLoaded) {
        companionLoaded = true;
        try {
          const settings = await callApi('/api/settings');
          const auto = (settings && settings.automation) || {};
          companionConfig = {
            role: ['inviter', 'rider', 'both'].includes(auto.travel_companion_role) ? auto.travel_companion_role : 'none',
            targetUid: String(auto.travel_companion_target_uid || ''),
            whitelist: String(auto.travel_companion_whitelist || ''),
            departDog: String(auto.travel_companion_depart_dog || ''),
            dogPref: String(auto.travel_companion_dog_pref || ''),
            departFirst: auto.travel_companion_depart_first === true,
          };
        } catch { /* 配置读不到时保持默认 */ }
      }
      if (state && state.dogs && state.dogs.length && !selectedDogId) {
        const idle = state.dogs.find((d) => d.unlocked && d.state === 0 && !d.guarding);
        if (idle) selectedDogId = idle.id;
      }
      if (state && state.foods && state.foods.length && !selectedFoodId) {
        const owned = state.foods.filter((f) => f.unlocked && f.owned > 0).sort((a, b) => b.level - a.level);
        if (owned[0]) selectedFoodId = owned[0].id;
      }
    } catch (err) {
      if (!disposed) { state = { error: (err && err.message) || '读取失败' }; pass = null; }
    } finally {
      loading = false;
      if (!disposed) { if (!companionEditing) render(); startPolling(); }
    }
  }

  async function doAction(label, fn) {
    if (actionBusy) return;
    actionBusy = label;
    render();
    try {
      const result = await fn();
      toast(`${label}成功`, 'success');
      await refresh(false);
      return result;
    } catch (err) {
      toast(`${label}失败：${(err && err.message) || err}`, 'error');
      return null;
    } finally {
      actionBusy = '';
      if (!disposed) render();
    }
  }

  function dogStateText(dog) {
    if (dog.busy) return '旅行中';
    if (dog.resting) return `休息中（剩余 ${fmtDuration(dog.restRemainingSec)}）`;
    if (dog.fatigued) return '疲劳中';
    if (dog.guarding) return '守护中';
    return '空闲';
  }
  function dogIcon(dog) {
    const i = dog && Number.isInteger(dog.index) ? dog.index : (state.dogs || []).findIndex((d) => String(d.id) === String(dog && dog.id));
    return ASSETS.dogs[i] || '';
  }
  function dogIconById(id) {
    const dog = (state.dogs || []).find((d) => String(d.id) === String(id));
    return dog ? dogIcon(dog) : '';
  }

  function hero(title, sub, seal) {
    return `<div class="pt-hero"><div class="pt-hero-title"><h2>${esc(title)}</h2><div class="pt-hero-sub">${esc(sub)}</div></div><div class="pt-seal">${esc(seal)}</div></div>`;
  }
  function tabButton(key, label) {
    return `<button class="pt-tab${activeTab === key ? ' active' : ''}" data-tab="${key}">${label}</button>`;
  }
  function sectionTitle(text) { return `<h3 class="pt-h3">${esc(text)}</h3>`; }

  function renderTripTab() {
    const trip = state.trip || {};
    const travelingDog = (state.dogs || []).find((d) => d.busy);
    const pendingLetters = (state.letters || []).filter((l) => Number(l.state) === 1);
    const selDog = (state.dogs || []).find((d) => String(d.id) === String(selectedDogId));
    const selFood = (state.foods || []).find((f) => String(f.id) === String(selectedFoodId));
    const selToy = (state.toys || []).find((t) => String(t.id) === String(selectedToyId));
    const canPlace = selDog && selDog.state === 0 && !selDog.guarding && selFood && Number(selFood.owned) > 0 && !trip.traveling;
    const companions = (state.companions || []).map((c) => c.nickname || c.uid).join('、');
    const placement = state.placement && (state.placement.food || state.placement.toy)
      ? [state.placement.food && `${state.placement.food.name || state.placement.food.id}×${state.placement.food.count}`,
         state.placement.toy && `${state.placement.toy.name || state.placement.toy.id}×${state.placement.toy.count}`].filter(Boolean).join(' + ') : '';
    let pct = 0;
    if (trip.traveling && trip.beginTime && trip.endTime && trip.endTime > trip.beginTime) {
      pct = Math.min(100, Math.max(0, Math.round((state.serverTime - trip.beginTime) / (trip.endTime - trip.beginTime) * 100)));
    }

    let html = '<div class="pt-trip-card">';
    if (trip.traveling) {
      html += `<div class="pt-trip-main"><b>${travelingDog ? esc(travelingDog.name) : '宠物犬'}旅行中</b><span>剩余 ${fmtDuration(trip.remainingSec)}</span></div>`;
      html += `<div class="pt-trip-sub">${companions ? `同行 ${esc(companions)}` : '单人旅行'}${placement ? ` · ${esc(placement)}` : ''}</div>`;
      html += `<div class="pt-progress"><i style="width:${pct}%"></i></div>`;
    } else {
      html += `<div class="pt-trip-main"><b>空闲</b><span>${state.settlePending ? '有结算待领' : '可以出发'}</span></div>`;
      if (placement) html += `<div class="pt-trip-sub">上次投入：${esc(placement)}</div>`;
    }
    html += '</div>';

    html += '<div class="pt-stats">';
    html += `<div class="pt-stat"><span>游历等级</span><b>Lv${state.level}</b></div>`;
    html += `<div class="pt-stat"><span>经验</span><b>${state.exp} / ${state.nextLevelExp > 0 ? state.nextLevelExp : '—'}</b></div>`;
    html += `<div class="pt-stat"><span>待领结算</span><b>${state.settlePending ? '有' : '无'}</b></div>`;
    html += `<div class="pt-stat"><span>待领来信</span><b>${pendingLetters.length} 封</b></div>`;
    html += '</div>';
    if (state.settlePending || pendingLetters.length) {
      html += '<div class="pt-actions">';
      if (state.settlePending) html += `<button class="pt-btn primary" data-action="claim-settle" ${actionBusy ? 'disabled' : ''}>领取游历结算</button>`;
      if (pendingLetters.length) html += `<button class="pt-btn" data-action="claim-letter" ${actionBusy ? 'disabled' : ''}>领取宠物来信（${pendingLetters.length} 封）</button>`;
      html += '</div>';
    }

    html += sectionTitle('出发');
    html += '<div class="pt-depart">';
    html += `<label class="pt-depart-card">${img(selDog ? dogIcon(selDog) : '', 'pt-depart-icon')}<span>宠物犬</span><select data-field="dog">`;
    for (const dog of state.dogs || []) {
      const disabled = !dog.unlocked || dog.state !== 0 || dog.guarding;
      html += `<option value="${esc(dog.id)}" ${String(dog.id) === String(selectedDogId) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${esc(dog.name)} · 加快 +${dog.speedBonus}% · ${dogStateText(dog)}${dog.unlocked ? '' : '（未解锁）'}</option>`;
    }
    html += '</select></label>';
    html += `<label class="pt-depart-card">${img(selFood ? ASSETS.foods[selFood.index] : '', 'pt-depart-icon')}<span>行囊食物</span><select data-field="food">`;
    for (const food of state.foods || []) {
      const disabled = !food.unlocked || Number(food.owned) <= 0;
      html += `<option value="${esc(food.id)}" ${String(food.id) === String(selectedFoodId) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${esc(food.name)} · ${esc(food.tag || '')}约${food.travelMinutes}分 · 库存${food.owned}${food.unlocked ? '' : '（未解锁）'}</option>`;
    }
    html += '</select></label>';
    html += `<label class="pt-depart-card">${img(selToy ? ASSETS.toys[selToy.index] : '', 'pt-depart-icon')}<span>玩具（可选）</span><select data-field="toy"><option value="">不带玩具</option>`;
    for (const toy of state.toys || []) {
      html += `<option value="${esc(toy.id)}" ${String(toy.id) === String(selectedToyId) ? 'selected' : ''} ${Number(toy.count) <= 0 ? 'disabled' : ''}>${esc(toy.name)} · 库存${toy.count}</option>`;
    }
    html += '</select></label></div>';
    html += `<button class="pt-btn primary pt-depart-btn" data-action="place" ${!canPlace || actionBusy ? 'disabled' : ''}>出 发</button>`;
    if (selDog && selDog.guarding) {
      html += `<div class="pt-actions"><button class="pt-btn" data-action="withdraw-dog" ${actionBusy ? 'disabled' : ''}>收回守护中的「${esc(selDog.name)}」</button></div>`;
    }
    if (selFood && Number(selFood.owned) <= 0 && selFood.shop) {
      html += `<div class="pt-actions"><button class="pt-btn" data-action="buy-food" ${actionBusy ? 'disabled' : ''}>购买「${esc(selFood.name)}」×1（${esc(selFood.currency || '')} ${selFood.price}）</button></div>`;
    }

    html += sectionTitle('宠物犬');
    html += '<div class="pt-list">';
    for (const dog of state.dogs || []) {
      html += `<div class="pt-item">${img(dogIcon(dog), 'pt-avatar')}<div class="pt-item-main"><b>${esc(dog.name)}</b><div class="pt-muted">旅行加快 +${dog.speedBonus}% · ${esc((dog.skillDesc || '').replace(/^特长：/, ''))}</div></div>`;
      html += `<span class="pt-pill${dog.busy ? ' busy' : ''}">${dogStateText(dog)}</span>`;
      if (dog.guarding) html += `<button class="pt-btn small" data-action="withdraw-dog" ${actionBusy ? 'disabled' : ''}>收回守护</button>`;
      if (!dog.busy && !dog.guarding && dog.unlocked && dog.state === 0) html += `<button class="pt-btn small" data-action="deploy-dog" data-dog="${esc(dog.id)}" ${actionBusy ? 'disabled' : ''}>启用看护</button>`;
      html += '</div>';
    }
    html += '</div>';

    if ((state.letters || []).length) {
      html += sectionTitle('宠物来信');
      html += '<div class="pt-list">';
      for (const letter of state.letters) {
        html += `<div class="pt-item">${img(dogIconById(letter.dogId), 'pt-avatar')}<div class="pt-item-main"><b>${esc(letter.dogName || letter.dogId)}</b> <span class="pt-muted">${fmtTime(letter.createdAt)}</span><div>${renderDiaryContent(letter.content || '')}</div><div class="pt-muted">奖励：${(letter.rewards || []).map((r) => `${esc(r.name || r.id)}×${r.count}`).join('、') || '—'}</div></div><span class="pt-pill">${Number(letter.state) === 1 ? '待领取' : '已领取'}</span></div>`;
      }
      html += '</div>';
    }
    return html;
  }

  function renderMapTab() {
    let html = '<div class="pt-map-wrap"><div class="pt-map">';
    html += img(ASSETS.map, 'pt-map-img', '川蜀地图');
    for (const city of state.cities || []) {
      const pos = CITY_POS[city.name];
      if (!pos) continue;
      const owned = (city.cards || []).filter((c) => c.owned).length;
      const total = (city.cards || []).length;
      html += `<div class="pt-pin${city.visited ? ' visited' : ''}" style="left:${pos[0]}%;top:${pos[1]}%" title="${esc(city.name)}"><span>${esc(city.name)}${total ? ` ${owned}/${total}` : ''}</span></div>`;
    }
    html += '</div><div class="pt-map-list">';
    for (const city of state.cities || []) {
      const owned = (city.cards || []).filter((c) => c.owned).length;
      const total = (city.cards || []).length;
      html += `<div class="pt-map-row">${img(ASSETS.cities[city.index], 'pt-city-icon')}<div class="pt-item-main"><b>${esc(city.name)}</b>${city.hidden ? ' <span class="pt-muted">隐藏</span>' : ''}<div class="pt-muted">${esc(city.desc || '')}</div></div><span class="${city.visited ? 'pt-orange' : 'pt-muted'}">${total ? `明信片 ${owned}/${total} · ` : ''}${city.visited ? '已到访' : '未到访'}</span></div>`;
    }
    html += '</div></div>';
    return html;
  }

  function diaryRewardTile(r) {
    const icons = { card: ASSETS.cards, collect: ASSETS.collect, food: ASSETS.foods, toy: ASSETS.toys };
    let icon = ITEM_ICONS[String(r.id)] || '';
    if (!icon && String(r.id) === '610312') icon = ASSETS.rewardDisplay;
    else if (!icon && icons[r.iconKind]) icon = icons[r.iconKind][r.iconIndex] || '';
    const count = Number(r.count) >= 10000 ? `${Math.round(Number(r.count) / 1000) / 10}万` : r.count;
    return `<div class="pt-diary-reward" title="${esc(r.name || r.id)}">${icon ? img(icon, 'pt-diary-reward-img') : `<span class="pt-diary-reward-glyph">${esc(String(r.name || '?').slice(0, 1))}</span>`}<span class="pt-diary-reward-count">${esc(count)}</span></div>`;
  }

  function renderDiariesTab() {
    const diaries = state.diaries || [];
    if (!diaries.length) return '<div class="pt-empty">还没有游历日记（出游归家后这里会记一笔）。</div>';
    let html = '<div class="pt-diary-book"><div class="pt-diary-book-title">🐾 游历日记 🐾</div><div class="pt-list">';
    for (const diary of diaries) {
      const companion = diary.isCompanion || diary.companionName;
      const dogIconUrl = ASSETS.dogs[diary.dogIndex] || dogIconById(diary.dogId);
      html += `<div class="pt-diary"><div class="pt-diary-head"><span class="pt-diary-mark${companion ? ' companion' : ''}">${companion ? '<em>同游</em>' : ''}</span><div class="pt-item-main"><div class="pt-diary-meta">${esc(diary.dateText || fmtTime(diary.createdAt))}${diary.city ? `　${esc(diary.city)}` : ''}${diary.weather ? `　${esc(diary.weather)}` : ''}</div></div>${Number(diary.state) === 1 ? '<span class="pt-diary-stamp">已查看</span>' : '<span class="pt-pill busy">未查看</span>'}</div>`;
      html += `<div class="pt-diary-body">${renderDiaryContent(diary.content)}</div>`;
      if (diary.dogName) html += `<div class="pt-diary-sign"><span>${esc(diary.dogName)}</span>${dogIconUrl ? img(dogIconUrl, 'pt-diary-sign-avatar') : ''}</div>`;
      if ((diary.rewards || []).length) html += `<div class="pt-diary-rewards"><div class="pt-diary-rewards-title">游历获得</div><div class="pt-diary-reward-row">${diary.rewards.map(diaryRewardTile).join('')}</div></div>`;
      html += '</div>';
    }
    return html + '</div></div>';
  }

  function rewardIcon(r) {
    if (String(r.itemId) === '1002') return COUPON_ICON;
    if (String(r.itemId) === '610312') return ASSETS.rewardDisplay;
    return '';
  }

  function renderCardsTab() {
    const collection = state.collection || {};
    const owned = collection.owned || 0;
    const total = collection.total || 0;
    let html = `<div class="pt-record-top">${img(ASSETS.recordTop, 'pt-record-top-img')}<div class="pt-record-chip">${img(ASSETS.cardChip, 'pt-chip-icon')}<b>${state.cardChipCount || 0}</b></div></div>`;
    html += '<div class="pt-subtabs">';
    html += `<button class="pt-subtab${cardsSubTab === 'cards' ? ' active' : ''}" data-subtab="cards">明信片册</button>`;
    html += `<button class="pt-subtab${cardsSubTab === 'collect' ? ' active' : ''}" data-subtab="collect">文创藏品</button>`;
    html += '</div>';

    if (cardsSubTab === 'collect') {
      html += '<div class="pt-series">蜀不胜数</div><div class="pt-collect-grid">';
      for (const item of collection.items || []) {
        const got = item.activated || item.ownCount > 0 || item.owned;
        const starText = item.activated ? `${item.starLevel} 星${item.displayed ? ' · 展示中' : ''}` : item.ownCount > 0 ? '已收集未激活' : '未拥有';
        html += `<div class="pt-collect-card${got ? '' : ' locked'}">${img(ASSETS.collect[item.index], 'pt-collect-img', item.name)}<b>${esc(item.name)}</b><div class="pt-muted">${esc(item.effectDesc || '')}</div><div class="pt-muted">${starText}</div>`;
        if (!item.activated && item.ownCount > 0) html += `<button class="pt-btn small primary" data-action="activate-collection" data-collection="${esc(item.id)}" ${actionBusy ? 'disabled' : ''}>激活</button>`;
        else if (item.activated && !item.displayed) html += `<button class="pt-btn small" data-action="display-collection" data-collection="${esc(item.id)}" ${actionBusy ? 'disabled' : ''}>展示</button>`;
        html += '</div>';
      }
      html += '</div>';
      return html;
    }

    // 官方进度：四川图册进度 owned/total + 5/10/20/30/40 档奖励轨。
    html += `<div class="pt-album"><div class="pt-album-head">四川图册进度：<b>${owned}/${total}</b></div>`;
    const rewards = collection.rewards || [];
    const maxTarget = rewards.length ? rewards[rewards.length - 1].target : total || 1;
    html += `<div class="pt-reward-track"><div class="pt-reward-line"><i style="width:${Math.min(100, owned / maxTarget * 100)}%"></i></div>`;
    for (const r of rewards) {
      const left = Math.min(100, r.target / maxTarget * 100);
      const cls = r.state === 'claimed' ? 'claimed' : r.state === 'claimable' ? 'claimable' : '';
      html += `<div class="pt-reward ${cls}" style="left:${left}%">`;
      html += `<div class="pt-reward-box rarity${r.rarity || 3}" style="background-image:url(${ASSETS.rarityBg[(r.rarity || 3) - 1] || ASSETS.rarityBg[2]})">${img(rewardIcon(r), 'pt-reward-icon', r.itemName)}<span>${r.count}</span>${r.state === 'claimed' ? '<em>✓</em>' : ''}</div>`;
      html += `<div class="pt-reward-target">${r.target}</div>`;
      if (r.state === 'claimable') html += `<button class="pt-btn small primary" data-action="claim-book-progress" data-target="${r.target}" ${actionBusy ? 'disabled' : ''}>领取</button>`;
      html += '</div>';
    }
    html += '</div></div>';

    // 官方卡册顺序（catalog 顺序），已收录显图，未收录灰卡。
    const byId = new Map();
    for (const city of state.cities || []) for (const card of city.cards || []) if (!byId.has(String(card.id))) byId.set(String(card.id), { ...card, city: city.name });
    const ordered = (state.cards || []).map((c) => ({ ...(byId.get(String(c.id)) || {}), ...c }));
    html += '<div class="pt-card-grid">';
    for (const card of ordered) {
      const dup = Math.max(0, (card.count || 0) - 1);
      html += `<div class="pt-postcard${card.owned ? '' : ' locked'}">`;
      if (card.owned) html += img(ASSETS.cards[card.index], 'pt-postcard-img', card.name);
      else html += '<div class="pt-postcard-empty">☆</div>';
      if (card.owned && dup > 0) html += `<span class="pt-dup">+${dup}</span>`;
      html += `<b>${esc(card.name)}</b>`;
      html += `<div class="pt-muted">${card.owned ? esc(card.city || '') : `未收录 · 碎片 ${card.cost || ''}`}</div>`;
      if (!card.owned && card.canExchange) html += `<button class="pt-btn small" data-action="unlock-card" data-card="${esc(card.id)}" ${actionBusy ? 'disabled' : ''}>碎片解锁</button>`;
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderPassTab() {
    let html = sectionTitle('川蜀纪行战令');
    if (!pass) return html + '<div class="pt-empty">战令数据读取中或暂不可用（刷新后重试）。</div>';
    html += `<div class="pt-stats"><div class="pt-stat"><span>积分</span><b>${pass.points || 0}</b></div><div class="pt-stat"><span>可领取</span><b>${(pass.claimable || []).length} 档</b></div><div class="pt-stat"><span>进阶</span><b>${pass.advancedUnlocked ? '已解锁' : '未解锁'}</b></div></div>`;
    if ((pass.claimable || []).length) {
      html += `<div class="pt-actions"><button class="pt-btn primary" data-action="claim-pass" ${actionBusy ? 'disabled' : ''}>领取全部可领档位（${pass.claimable.length} 档）</button></div>`;
    }
    html += '<div class="pt-list">';
    for (const tier of pass.tiers || []) {
      const stateText = tier.state === 3 ? '已领取' : tier.state === 2 ? '可领取' : '未达成';
      html += `<div class="pt-item"><div class="pt-item-main"><b>第 ${tier.tier} 档</b> <span class="pt-muted">需 ${tier.points} 积分</span><div class="pt-muted">${(tier.rewards || []).map((r) => `${esc(r.name || r.id)}×${r.count}`).join('、') || '—'}</div></div><span class="pt-pill${tier.state === 2 ? ' busy' : ''}">${stateText}</span></div>`;
    }
    return html + '</div>';
  }

  function chipGroup(kind, options, current) {
    return `<div class="pt-chips">${options.map(([value, label]) =>
      `<button class="pt-chip${String(current) === String(value) ? ' active' : ''}" data-chip="${kind}" data-value="${esc(value)}">${esc(label)}</button>`).join('')}</div>`;
  }

  function renderInvitesTab() {
    const role = companionConfig.role;
    const invites = state.invites || { sent: [], received: [] };
    let html = sectionTitle('本号角色');
    html += `<div class="pt-roles">${[['none', '不参与'], ['inviter', '邀请方'], ['rider', '蹭车方'], ['both', '双角色']]
      .map(([v, label]) => `<button class="pt-role${role === v ? ' active' : ''}" data-chip="role" data-value="${v}">${label}</button>`).join('')}</div>`;

    if (role === 'rider') {
      const received = (invites.received || []).length;
      html += `<div class="pt-trip-card"><div class="pt-trip-main"><b>${received ? `收到 ${received} 个邀请` : '等待邀请'}</b><span>${state.trip && state.trip.traveling ? '旅行中' : '空闲'}</span></div></div>`;
    }
    if (role === 'inviter' || role === 'both') {
      html += sectionTitle('邀请目标');
      html += `<input class="pt-input" data-companion="targetUid" placeholder="填写邀请目标 gid，多个用逗号分隔" value="${esc(companionConfig.targetUid)}">`;
      html += sectionTitle('出发派狗');
      html += chipGroup('departDog', DEPART_DOGS, companionConfig.departDog || '');
    }
    if (role === 'rider' || role === 'both') {
      html += sectionTitle('接车白名单');
      html += `<input class="pt-input" data-companion="whitelist" placeholder="填写接车白名单 gid，多个用逗号分隔（留空都接）" value="${esc(companionConfig.whitelist)}">`;
      html += sectionTitle('接车选狗');
      const prefs = String(companionConfig.dogPref || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      html += `<div class="pt-chips">${PREF_DOGS.map((name) =>
        `<button class="pt-chip${prefs.includes(name) ? ' active' : ''}" data-chip="dogPref" data-value="${esc(name)}">${esc(name)}</button>`).join('')}</div>`;
      if (role === 'rider') {
        html += sectionTitle('接车范围');
        html += chipGroup('departDog', [['bichon', '只接比熊/护主犬快车'], ['any', '接任意狗的车']], companionConfig.departDog === 'any' ? 'any' : 'bichon');
      }
    }
    if (role === 'both') {
      html += `<button class="pt-more" data-action="toggle-more">更多配置 <span>${moreOpen ? '收起 ▴' : '展开 ▾'}</span></button>`;
      if (moreOpen) {
        html += sectionTitle('出发优先');
        html += chipGroup('departFirst', [['', '先排队上车'], ['1', '护主犬好了先出发邀人']], companionConfig.departFirst ? '1' : '');
      }
    }
    if (role !== 'none') {
      html += `<button class="pt-btn primary pt-depart-btn" data-action="save-companion" ${actionBusy ? 'disabled' : ''}>保 存</button>`;
    }

    html += sectionTitle('收到的邀请');
    if (!(invites.received || []).length) html += '<div class="pt-empty">暂无收到的同游邀请。</div>';
    else {
      html += '<div class="pt-list">';
      for (const inv of invites.received) {
        const dogName = inv.ownerDogName || '';
        html += `<div class="pt-item">${img(dogIconById(inv.ownerDogId), 'pt-avatar')}<div class="pt-item-main"><b>${esc(inv.nickname || inv.uid)}</b><div class="pt-muted">${dogName ? `${esc(dogName)} · ` : ''}行程约 ${inv.durationMin || Math.round((inv.durationSec || 0) / 60)} 分钟</div></div>`;
        html += `<button class="pt-btn small primary" data-action="accept-invite" data-uid="${esc(inv.uid)}" data-code="${esc(inv.inviteCode || '')}" data-state="${esc(inv.state || '')}" ${actionBusy ? 'disabled' : ''}>上车</button></div>`;
      }
      html += '</div>';
    }

    html += sectionTitle('好友');
    const invitable = (invites.sent || []).filter((row) => Number(row.state) === 1);
    const traveling = (invites.sent || []).filter((row) => Number(row.state) === 3);
    const companions = (invites.sent || []).filter((row) => Number(row.state) === 6);
    if (!invitable.length && !traveling.length && !companions.length) html += '<div class="pt-empty">暂无好友邀请信息。</div>';
    else {
      html += '<div class="pt-list">';
      for (const row of invitable) html += `<div class="pt-item"><div class="pt-item-main"><b>${esc(row.nickname || row.uid)}</b><div class="pt-muted">gid ${esc(row.uid)} · Lv${row.level || ''}</div></div><button class="pt-btn small primary" data-action="send-invite" data-uid="${esc(row.uid)}" ${actionBusy ? 'disabled' : ''}>邀请同游</button></div>`;
      for (const row of traveling) html += `<div class="pt-item"><div class="pt-item-main"><b>${esc(row.nickname || row.uid)}</b><div class="pt-muted">gid ${esc(row.uid)}</div></div><span class="pt-pill">旅行中${row.endTime ? `（预计 ${fmtTime(row.endTime)} 归家）` : ''}</span></div>`;
      for (const row of companions) html += `<div class="pt-item"><div class="pt-item-main"><b>${esc(row.nickname || row.uid)}</b><div class="pt-muted">gid ${esc(row.uid)}</div></div><span class="pt-pill busy">已同行</span></div>`;
      html += '</div>';
    }
    if (state.inviteCode || state.inviteDeadline) {
      html += `<div class="pt-muted pt-invite-code">邀请码：${esc(state.inviteCode || '—')}${state.inviteDeadline ? `（邀请窗口至 ${fmtTime(state.inviteDeadline)}）` : ''}</div>`;
    }
    return html;
  }

  function render() {
    if (disposed || !el) return;
    const acc = accountId();
    const titles = { trip: ['川蜀纪行', '蜀地游'], map: ['川蜀地图', '蜀地游'], diaries: ['游历日记', '蜀地游'], cards: ['旅行纪念', '纪念册'], pass: ['川蜀纪行', '战令'], invites: ['同游', '结伴行'] };
    const [title, seal] = titles[activeTab] || titles.trip;
    let html = '<div class="pt-panel">';
    html += hero(title, `宠物旅行 · ${state && !state.error ? `${fmtTime(state.beginTime).slice(0, 10)} 至 ${fmtTime(state.endTime).slice(0, 10)}` : '2026-12-11 至 2027-01-09'}`, seal);
    html += `<div class="pt-head-actions"><button class="pt-btn small" data-action="reload-plugin" ${loading || actionBusy ? 'disabled' : ''}>重启插件</button><button class="pt-btn small" data-action="refresh" ${loading || actionBusy ? 'disabled' : ''}>${loading ? '刷新中…' : '刷新'}</button></div>`;

    if (!acc) {
      el.innerHTML = html + '<div class="pt-empty">未选择账号：请先在面板左上角选择一个已登录的账号。</div></div>';
      bindEvents(); return;
    }
    if (loading && !state) {
      el.innerHTML = html + '<div class="pt-empty">旅行状态读取中…</div></div>';
      bindEvents(); return;
    }
    if (state && state.error) {
      el.innerHTML = html + `<div class="pt-error">读取失败：${esc(state.error)}<div class="pt-muted">可能是账号未运行或服务端暂不可用，点刷新重试。</div></div></div>`;
      bindEvents(); return;
    }
    if (!state) {
      el.innerHTML = html + '<div class="pt-empty">暂无数据，点刷新读取。</div></div>';
      bindEvents(); return;
    }
    if (!state.active) html += '<div class="pt-empty">川蜀纪行活动不在有效期内，页面只展示上次读到的状态，自动化已停跑。</div>';

    html += '<div class="pt-tabs">';
    html += tabButton('trip', '出行') + tabButton('map', '地图') + tabButton('diaries', '日记')
      + tabButton('cards', '明信片') + tabButton('pass', '战令') + tabButton('invites', '同游');
    html += '</div>';

    if (activeTab === 'trip') html += renderTripTab();
    else if (activeTab === 'map') html += renderMapTab();
    else if (activeTab === 'diaries') html += renderDiariesTab();
    else if (activeTab === 'cards') html += renderCardsTab();
    else if (activeTab === 'pass') html += renderPassTab();
    else if (activeTab === 'invites') html += renderInvitesTab();

    html += `<div class="pt-foot"><button class="pt-btn small" data-action="tick" ${actionBusy ? 'disabled' : ''}>手动跑一轮自动化</button></div>`;
    el.innerHTML = html + '</div>';
    bindEvents();
  }

  function bindEvents() {
    if (!el) return;
    el.querySelectorAll('[data-tab]').forEach((btn) => btn.addEventListener('click', () => { activeTab = btn.getAttribute('data-tab'); render(); }));
    el.querySelectorAll('[data-subtab]').forEach((btn) => btn.addEventListener('click', () => { cardsSubTab = btn.getAttribute('data-subtab'); render(); }));
    el.querySelectorAll('[data-chip]').forEach((btn) => btn.addEventListener('click', () => {
      const kind = btn.getAttribute('data-chip');
      const value = btn.getAttribute('data-value');
      if (kind === 'role') companionConfig.role = value;
      else if (kind === 'departDog') companionConfig.departDog = value;
      else if (kind === 'departFirst') companionConfig.departFirst = value === '1';
      else if (kind === 'dogPref') {
        const prefs = String(companionConfig.dogPref || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        const i = prefs.indexOf(value);
        if (i >= 0) prefs.splice(i, 1); else prefs.push(value);
        companionConfig.dogPref = prefs.join(',');
      }
      render();
    }));
    el.querySelectorAll('[data-field]').forEach((sel) => sel.addEventListener('change', () => {
      const field = sel.getAttribute('data-field');
      if (field === 'dog') selectedDogId = sel.value;
      else if (field === 'food') selectedFoodId = sel.value;
      else if (field === 'toy') selectedToyId = sel.value;
      render();
    }));
    el.querySelectorAll('[data-companion]').forEach((input) => {
      const key = input.getAttribute('data-companion');
      input.addEventListener('input', () => { companionConfig[key] = input.value; });
      input.addEventListener('focus', () => { companionEditing = true; });
      input.addEventListener('blur', () => { companionEditing = false; });
    });
    el.querySelectorAll('[data-action]').forEach((btn) => btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-action');
      if (action === 'toggle-more') { moreOpen = !moreOpen; render(); return; }
      if (action === 'refresh') { void refresh(true); return; }
      if (action === 'reload-plugin') { void doAction('重启插件', () => callApi('/api/plugins/reload', { method: 'POST', body: JSON.stringify({ slug: 'pet-travel' }) })); return; }
      if (action === 'tick') { void doAction('手动跑一轮自动化', () => callApi('/api/activity/pet-travel/tick', { method: 'POST', body: '{}' })); return; }
      if (action === 'claim-settle') { void doAction('领取游历结算', () => callApi('/api/activity/pet-travel/settle/claim', { method: 'POST', body: '{}' })); return; }
      if (action === 'claim-letter') { void doAction('领取宠物来信', () => callApi('/api/activity/pet-travel/letter/claim', { method: 'POST', body: '{}' })); return; }
      if (action === 'claim-pass') { void doAction('领取战令', () => callApi('/api/activity/pet-travel/pass/claim', { method: 'POST', body: '{}' })); return; }
      if (action === 'place') {
        void doAction('出发', () => callApi('/api/activity/pet-travel/place', {
          method: 'POST',
          body: JSON.stringify({ foodId: selectedFoodId, foodCount: 1, toyId: selectedToyId || undefined, toyCount: 1, dogId: selectedDogId }),
        }));
        return;
      }
      if (action === 'buy-food') {
        const food = (state.foods || []).find((f) => String(f.id) === String(selectedFoodId));
        if (!food || !food.shop) return;
        void doAction('购买行囊食物', () => callApi('/api/activity/pet-travel/food/buy', { method: 'POST', body: JSON.stringify({ goodsId: food.shop.goods_id, count: 1 }) }));
        return;
      }
      if (action === 'withdraw-dog') { void doAction('收回守护', () => callApi('/api/activity/pet-travel/dog/withdraw', { method: 'POST', body: '{}' })); return; }
      if (action === 'deploy-dog') { void doAction('启用看护', () => callApi('/api/activity/pet-travel/dog/deploy', { method: 'POST', body: JSON.stringify({ dogId: btn.getAttribute('data-dog') }) })); return; }
      if (action === 'claim-book-progress') { void doAction('领取图鉴进度奖励', () => callApi('/api/activity/pet-travel/book-progress/claim', { method: 'POST', body: JSON.stringify({ target: Number(btn.getAttribute('data-target')) }) })); return; }
      if (action === 'activate-collection') { void doAction('激活文创藏品', () => callApi('/api/activity/pet-travel/collection/activate', { method: 'POST', body: JSON.stringify({ collectionId: btn.getAttribute('data-collection') }) })); return; }
      if (action === 'display-collection') { void doAction('展示文创藏品', () => callApi('/api/activity/pet-travel/collection/display', { method: 'POST', body: JSON.stringify({ collectionId: btn.getAttribute('data-collection'), displayed: true }) })); return; }
      if (action === 'unlock-card') { void doAction('碎片解锁明信片', () => callApi('/api/activity/pet-travel/card/unlock', { method: 'POST', body: JSON.stringify({ cardId: btn.getAttribute('data-card') }) })); return; }
      if (action === 'send-invite') { void doAction('邀请同游', () => callApi('/api/activity/pet-travel/invite/send', { method: 'POST', body: JSON.stringify({ uid: btn.getAttribute('data-uid') }) })); return; }
      if (action === 'accept-invite') {
        // 乘客不带 food/toy，companionFlag 填邀请 state（2026-12-25 抓包）。
        if (!selectedDogId) { toast('先在出行页选好宠物犬再上车', 'error'); return; }
        void doAction('接受同游邀请', () => callApi('/api/activity/pet-travel/place', {
          method: 'POST',
          body: JSON.stringify({
            dogId: selectedDogId, companionUid: btn.getAttribute('data-uid'),
            companionFlag: Number(btn.getAttribute('data-state')) || 0, inviteCode: btn.getAttribute('data-code') || '',
          }),
        }));
        return;
      }
      if (action === 'save-companion') {
        void doAction('保存同游配置', () => callApi('/api/automation', {
          method: 'POST',
          body: JSON.stringify({
            travel_companion_role: companionConfig.role,
            travel_companion_target_uid: companionConfig.targetUid,
            travel_companion_whitelist: companionConfig.whitelist,
            travel_companion_depart_dog: companionConfig.departDog,
            travel_companion_dog_pref: companionConfig.dogPref,
            travel_companion_depart_first: companionConfig.departFirst === true || companionConfig.departFirst === '1',
          }),
        }));
      }
    }));
  }

  function onVisibilityChange() {
    if (document.hidden) stopPolling();
    else if (!disposed) { void refresh(false); startPolling(); }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);
  void refresh(true);

  return {
    unmount() {
      disposed = true;
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (el) el.innerHTML = '';
    },
  };
}

export { mount };
export default { mount };
