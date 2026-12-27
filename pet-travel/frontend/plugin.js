/**
 * 川蜀纪行 · 宠物旅行插件前端（自包含 ES 模块，无构建步骤）。
 *
 * 宿主 PluginPanelHost 动态 import 本文件后调 mount(el) 挂载；
 * 返回 { unmount }。账号与 token 与主应用同读 localStorage
 *（current_account_id / admin_token，VueUse useStorage 存的是 JSON 字符串）。
 * toast 经 farmbot:plugin-toast 事件桥回主应用。
 */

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
    .replace(/<b>/gi, '\u0001').replace(/<\/b>/gi, '\u0002')
    // 颜色标签容忍空格/引号；也认旧前端漏出的占位符形态 \u0003#ff7418\u0004。
    .replace(/<color\s*=\s*"?#([0-9a-fA-F]{6})"?\s*>/gi, '\u0003$1\u0004')
    .replace(/\u0003#?([0-9a-fA-F]{6})\u0004/g, '\u0003$1\u0004')
    .replace(/<\/color>/gi, '\u0005');
  const escaped = esc(withPlaceholders);
  return escaped
    .replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>')
    .replace(/\u0003([0-9a-fA-F]{6})\u0004/g, '<span style="color:#$1">')
    .replace(/\u0005/g, '</span>')
    // 任何残留占位符/孤立颜色码都不许漏到界面（显示成 □#ff7418□）。
    .replace(/[\u0001-\u0005]/g, '');
}

function mount(el) {
  let disposed = false;
  let state = null;      // getTravelActivity 的 DTO
  let pass = null;       // getTravelPass 的 DTO
  let loading = false;
  let refreshTimer = null;
  let activeTab = 'trip';
  let selectedDogId = '';
  let selectedFoodId = '';
  let selectedToyId = '';
  let actionBusy = '';
  // 同游联动配置（宿主 automation 配置，活动页读写；轮询重渲染时靠闭包值保留输入）。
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
    if (state && !state.active) return; // 活动结束停同步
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
        } catch { /* 配置读不到时保持默认，保存时以输入为准 */ }
      }
      if (state && state.dogs && state.dogs.length && !selectedDogId) {
        const idle = state.dogs.find((d) => d.unlocked && d.state === 0 && !d.guarding);
        if (idle) selectedDogId = idle.id;
      }
      if (state && state.foods && state.foods.length && !selectedFoodId) {
        const owned = state.foods.filter((f) => f.unlocked && f.owned > 0)
          .sort((a, b) => b.level - a.level);
        if (owned[0]) selectedFoodId = owned[0].id;
      }
    } catch (err) {
      if (!disposed) {
        state = { error: (err && err.message) || '读取失败' };
        pass = null;
      }
    } finally {
      loading = false;
      // 正在编辑同游配置时不重渲染，避免轮询把输入焦点冲掉。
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

  function tabButton(key, label) {
    return `<button class="pt-tab${activeTab === key ? ' active' : ''}" data-tab="${key}">${label}</button>`;
  }

  function dogStateText(dog) {
    if (dog.busy) return '旅行中';
    if (dog.resting) return `休息中（剩余 ${fmtDuration(dog.restRemainingSec)}）`;
    if (dog.fatigued) return '疲劳中';
    if (dog.guarding) return '守护中';
    return '空闲';
  }

  function renderTripTab() {
    if (!state) return '';
    const trip = state.trip || {};
    const travelingDog = (state.dogs || []).find((d) => d.busy);
    const pendingLetters = (state.letters || []).filter((l) => Number(l.state) === 1);
    const selDog = (state.dogs || []).find((d) => String(d.id) === String(selectedDogId));
    const selFood = (state.foods || []).find((f) => String(f.id) === String(selectedFoodId));
    const selToy = (state.toys || []).find((t) => String(t.id) === String(selectedToyId));
    const canPlace = selDog && selDog.state === 0 && !selDog.guarding && selFood && Number(selFood.owned) > 0 && !trip.traveling;

    let html = '<div class="pt-section">';
    html += '<div class="pt-row">';
    html += `<div class="pt-stat"><span class="pt-stat-label">行程</span><b>${trip.traveling ? `旅行中（${travelingDog ? esc(travelingDog.name) : ''}，剩余 ${fmtDuration(trip.remainingSec)}）` : '空闲'}</b></div>`;
    html += `<div class="pt-stat"><span class="pt-stat-label">游历等级</span><b>Lv${state.level}（${state.exp}/${state.nextLevelExp > 0 ? state.nextLevelExp : '—'}）</b></div>`;
    html += `<div class="pt-stat"><span class="pt-stat-label">待领结算</span><b>${state.settlePending ? '有' : '无'}</b></div>`;
    html += `<div class="pt-stat"><span class="pt-stat-label">待领来信</span><b>${pendingLetters.length} 封</b></div>`;
    html += '</div>';

    if (state.settlePending) {
      html += `<div class="pt-actions"><button class="pt-btn primary" data-action="claim-settle" ${actionBusy ? 'disabled' : ''}>领取游历结算</button></div>`;
    }
    if (pendingLetters.length) {
      html += `<div class="pt-actions"><button class="pt-btn" data-action="claim-letter" ${actionBusy ? 'disabled' : ''}>领取宠物来信（${pendingLetters.length} 封待领）</button></div>`;
    }
    if (state.placement && (state.placement.food || state.placement.toy)) {
      html += `<div class="pt-note">本次投入：${state.placement.food ? `${esc(state.placement.food.name || state.placement.food.id)}×${state.placement.food.count}` : ''}${state.placement.toy ? ` ＋ ${esc(state.placement.toy.name || state.placement.toy.id)}×${state.placement.toy.count}` : ''}</div>`;
    }
    if ((state.companions || []).length) {
      html += `<div class="pt-note">同行好友：${state.companions.map((c) => esc(c.nickname || c.uid)).join('、')}</div>`;
    }
    html += '</div>';

    // 出发
    html += '<div class="pt-section"><h3>出发</h3>';
    html += '<div class="pt-field"><label>宠物犬</label><select data-field="dog">';
    for (const dog of state.dogs || []) {
      const disabled = !dog.unlocked || dog.state !== 0 || dog.guarding;
      html += `<option value="${esc(dog.id)}" ${String(dog.id) === String(selectedDogId) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${esc(dog.name)}（旅行加快 +${dog.speedBonus}%）— ${dogStateText(dog)}${dog.unlocked ? '' : '（未解锁）'}</option>`;
    }
    html += '</select></div>';
    html += '<div class="pt-field"><label>行囊食物</label><select data-field="food">';
    for (const food of state.foods || []) {
      const disabled = !food.unlocked || Number(food.owned) <= 0;
      html += `<option value="${esc(food.id)}" ${String(food.id) === String(selectedFoodId) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${esc(food.name)}（${food.tag || ''}，约 ${food.travelMinutes} 分钟）— 库存 ${food.owned}${food.unlocked ? '' : '（未解锁）'}</option>`;
    }
    html += '</select></div>';
    html += '<div class="pt-field"><label>玩具（可选）</label><select data-field="toy"><option value="">不带玩具</option>';
    for (const toy of state.toys || []) {
      const disabled = Number(toy.count) <= 0;
      html += `<option value="${esc(toy.id)}" ${String(toy.id) === String(selectedToyId) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${esc(toy.name)}（${esc(toy.type || '')}）— 库存 ${toy.count}</option>`;
    }
    html += '</select></div>';
    html += `<div class="pt-actions"><button class="pt-btn primary" data-action="place" ${!canPlace || actionBusy ? 'disabled' : ''}>出发</button>`;
    if (selDog && selDog.guarding) {
      html += `<button class="pt-btn" data-action="withdraw-dog" ${actionBusy ? 'disabled' : ''}>收回守护中的「${esc(selDog.name)}」</button>`;
    }
    html += '</div>';
    if (selFood && Number(selFood.owned) <= 0 && selFood.shop) {
      html += `<div class="pt-actions"><button class="pt-btn" data-action="buy-food" ${actionBusy ? 'disabled' : ''}>购买「${esc(selFood.name)}」×1（${esc(selFood.currency || '')} ${selFood.price}）</button></div>`;
    }
    html += '</div>';

    // 狗列表
    html += '<div class="pt-section"><h3>宠物犬</h3><div class="pt-list">';
    for (const dog of state.dogs || []) {
      html += `<div class="pt-item"><div><b>${esc(dog.name)}</b><span class="pt-muted"> 旅行加快 +${dog.speedBonus}% · ${esc(dog.skillDesc || '')}</span></div><div class="pt-item-state">${dogStateText(dog)}</div>`;
      if (dog.guarding) html += `<button class="pt-btn small" data-action="withdraw-dog" ${actionBusy ? 'disabled' : ''}>收回守护</button>`;
      if (!dog.busy && !dog.guarding && dog.unlocked && dog.state === 0) html += `<button class="pt-btn small" data-action="deploy-dog" data-dog="${esc(dog.id)}" ${actionBusy ? 'disabled' : ''}>启用看护</button>`;
      html += '</div>';
    }
    html += '</div></div>';

    // 来信
    if ((state.letters || []).length) {
      html += '<div class="pt-section"><h3>宠物来信</h3><div class="pt-list">';
      for (const letter of state.letters) {
        html += `<div class="pt-item"><div><b>${esc(letter.dogName || letter.dogId)}</b><span class="pt-muted"> ${fmtTime(letter.createdAt)}</span><div>${renderDiaryContent(letter.content || '')}</div><div class="pt-muted">奖励：${(letter.rewards || []).map((r) => `${esc(r.name || r.id)}×${r.count}`).join('、') || '—'}</div></div><div class="pt-item-state">${Number(letter.state) === 1 ? '待领取' : '已领取'}</div></div>`;
      }
      html += '</div></div>';
    }
    return html;
  }

  function renderMapTab() {
    if (!state) return '';
    let html = '<div class="pt-section"><h3>川蜀地图</h3><div class="pt-list">';
    for (const city of state.cities || []) {
      const ownedCards = (city.cards || []).filter((c) => c.owned).length;
      html += `<div class="pt-item"><div><b>${esc(city.name)}</b>${city.hidden ? '（隐藏地点）' : ''}<span class="pt-muted"> ${esc(city.desc || '')}</span><div class="pt-muted">明信片 ${ownedCards}/${(city.cards || []).length} · ${city.visited ? '已到访' : '未到访'}</div></div></div>`;
    }
    html += '</div></div>';
    return html;
  }

  function renderDiariesTab() {
    if (!state) return '';
    const diaries = state.diaries || [];
    if (!diaries.length) return '<div class="pt-section"><div class="pt-empty">还没有游历日记（出游归家后这里会记一笔）。</div></div>';
    let html = '<div class="pt-section"><h3>游历日记</h3><div class="pt-list">';
    for (const diary of diaries) {
      html += `<div class="pt-diary"><div class="pt-diary-head"><b>${esc(diary.city || '')}</b><span class="pt-muted"> ${esc(diary.dateText || fmtTime(diary.createdAt))} · ${esc(diary.weather || '')} · ${esc(diary.dogName || '')}${diary.companionName ? ` · 同游 ${esc(diary.companionName)}` : ''}</span><span class="pt-item-state">${Number(diary.state) === 1 ? '已查看' : '未查看'}</span></div>`;
      html += `<div class="pt-diary-body">${renderDiaryContent(diary.content)}</div>`;
      if ((diary.rewards || []).length) html += `<div class="pt-muted">奖励：${diary.rewards.map((r) => `${esc(r.name || r.id)}×${r.count}`).join('、')}</div>`;
      html += '</div>';
    }
    html += '</div></div>';
    return html;
  }

  function renderCardsTab() {
    if (!state) return '';
    const collection = state.collection || {};
    let html = '<div class="pt-section">';
    html += `<div class="pt-row"><div class="pt-stat"><span class="pt-stat-label">明信片</span><b>${collection.owned || 0}/${collection.total || 0}</b></div>`;
    html += `<div class="pt-stat"><span class="pt-stat-label">卡牌碎片·川蜀</span><b>${state.cardChipCount || 0}</b></div></div>`;
    if ((collection.rewards || []).length) {
      html += '<div class="pt-list">';
      for (const r of collection.rewards) {
        const rewardState = r.state === 'claimed' ? '已领取' : r.state === 'claimable' ? '可领取' : '未达成';
        html += `<div class="pt-item"><div>集齐 ${r.target} 张 → ${esc(r.itemName)}×${r.count}</div><div class="pt-item-state">${rewardState}${r.state === 'claimable' ? ` <button class="pt-btn small primary" data-action="claim-book-progress" data-target="${r.target}" ${actionBusy ? 'disabled' : ''}>领取</button>` : ''}</div></div>`;
      }
      html += '</div>';
    }
    html += '</div>';
    html += '<div class="pt-section"><h3>明信片卡册</h3><div class="pt-cards">';
    for (const city of state.cities || []) {
      for (const card of city.cards || []) {
        html += `<div class="pt-card${card.owned ? ' owned' : ''}"><b>${esc(card.name)}</b><div class="pt-muted">${'★'.repeat(Math.max(0, card.star || 0))}${esc(card.desc || '')}</div><div class="pt-muted">${card.owned ? '已收录' : `未收录 · 碎片 ${card.cost}`} · ${esc(city.name)}</div>`;
        if (!card.owned && card.canExchange) html += `<button class="pt-btn small" data-action="unlock-card" data-card="${esc(card.id)}" ${actionBusy ? 'disabled' : ''}>碎片解锁</button>`;
        html += '</div>';
      }
    }
    html += '</div></div>';
    if ((collection.items || []).length) {
      html += '<div class="pt-section"><h3>文创藏品（熊猫基地）</h3><div class="pt-list">';
      for (const item of collection.items) {
        const starText = item.activated ? `${item.starLevel} 星${item.displayed ? ' · 展示中' : ''}` : item.ownCount > 0 ? '已收集未激活' : '未拥有';
        const itemBtn = !item.activated && item.ownCount > 0
          ? ` <button class="pt-btn small primary" data-action="activate-collection" data-collection="${esc(item.id)}" ${actionBusy ? 'disabled' : ''}>激活</button>`
          : item.activated && !item.displayed
            ? ` <button class="pt-btn small" data-action="display-collection" data-collection="${esc(item.id)}" ${actionBusy ? 'disabled' : ''}>展示</button>` : '';
        html += `<div class="pt-item"><div><b>${esc(item.name)}</b><span class="pt-muted"> ${esc(item.effectDesc || '')} · ${esc(item.city || '')}</span><div class="pt-muted">${esc(item.desc || '')}</div></div><div class="pt-item-state">${starText}${itemBtn}</div></div>`;
      }
      html += '</div></div>';
    }
    return html;
  }

  function renderPassTab() {
    let html = '<div class="pt-section"><h3>川蜀纪行战令</h3>';
    if (!pass) {
      html += '<div class="pt-empty">战令数据读取中或暂不可用（刷新后重试）。</div></div>';
      return html;
    }
    html += `<div class="pt-row"><div class="pt-stat"><span class="pt-stat-label">积分</span><b>${pass.points || 0}</b></div><div class="pt-stat"><span class="pt-stat-label">可领取</span><b>${(pass.claimable || []).length} 档</b></div><div class="pt-stat"><span class="pt-stat-label">进阶</span><b>${pass.advancedUnlocked ? '已解锁' : '未解锁'}</b></div></div>`;
    if ((pass.claimable || []).length) {
      html += `<div class="pt-actions"><button class="pt-btn primary" data-action="claim-pass" ${actionBusy ? 'disabled' : ''}>领取全部可领档位（${pass.claimable.length} 档）</button></div>`;
    }
    html += '<div class="pt-list">';
    for (const tier of pass.tiers || []) {
      const stateText = tier.state === 3 ? '已领取' : tier.state === 2 ? '可领取' : '未达成';
      html += `<div class="pt-item"><div><b>第 ${tier.tier} 档</b><span class="pt-muted"> 需 ${tier.points} 积分</span><div class="pt-muted">${(tier.rewards || []).map((r) => `${esc(r.name || r.id)}×${r.count}`).join('、') || '—'}</div></div><div class="pt-item-state">${stateText}</div></div>`;
    }
    html += '</div></div>';
    return html;
  }

  function renderCompanionConfig() {
    const role = companionConfig.role;
    let html = '<div class="pt-section"><h3>同游联动自动化</h3>';
    html += '<div class="pt-field"><label>本号角色</label><select data-companion="role">';
    html += `<option value="none" ${role === 'none' ? 'selected' : ''}>不参与（单人出发按自动化开关）</option>`;
    html += `<option value="inviter" ${role === 'inviter' ? 'selected' : ''}>邀请方 · 小号（比熊出发后邀请大号）</option>`;
    html += `<option value="rider" ${role === 'rider' ? 'selected' : ''}>蹭车方 · 大号（只接小号邀请，不单人出发）</option>`;
    html += `<option value="both" ${role === 'both' ? 'selected' : ''}>双角色（出发邀请 + 接车）</option>`;
    html += '</select></div>';
    if (role === 'inviter' || role === 'both') {
      html += `<div class="pt-field"><label>邀请目标 uid</label><input data-companion="targetUid" placeholder="多个 uid 逗号分隔（好友列表里有）" value="${esc(companionConfig.targetUid)}"></div>`;
      html += '<div class="pt-field"><label>出发派哪只狗</label><select data-companion="departDog">';
      html += `<option value="" ${!companionConfig.departDog ? 'selected' : ''}>比熊犬（小号默认）</option>`;
      html += `<option value="guard" ${companionConfig.departDog === 'guard' ? 'selected' : ''}>护主犬（大号）</option>`;
      html += `<option value="shepherd" ${companionConfig.departDog === 'shepherd' ? 'selected' : ''}>牧羊犬</option>`;
      html += `<option value="spot" ${companionConfig.departDog === 'spot' ? 'selected' : ''}>斑点狗</option>`;
      html += `<option value="corgi" ${companionConfig.departDog === 'corgi' ? 'selected' : ''}>柯基</option>`;
      html += `<option value="rural" ${companionConfig.departDog === 'rural' ? 'selected' : ''}>田园犬</option>`;
      html += `<option value="any" ${companionConfig.departDog === 'any' ? 'selected' : ''}>任意狗随意出发（比熊在家看护）</option>`;
      html += '</select></div>';
    }
    if (role === 'rider') {
      html += '<div class="pt-field"><label>接车口径</label><select data-companion="departDog">';
      html += `<option value="bichon" ${companionConfig.departDog !== 'any' ? 'selected' : ''}>只接比熊/护主犬快车（大号）</option>`;
      html += `<option value="any" ${companionConfig.departDog === 'any' ? 'selected' : ''}>接任意狗的车（小号配对，比熊在家看护）</option>`;
      html += '</select></div>';
    }
    if (role === 'rider' || role === 'both') {
      html += `<div class="pt-field"><label>接车白名单 uid</label><input data-companion="whitelist" placeholder="留空 = 谁的比熊/护主犬车都接" value="${esc(companionConfig.whitelist)}"></div>`;
      html += `<div class="pt-field"><label>接车选狗优先</label><input data-companion="dogPref" placeholder="狗名逗号分隔，如 柯基犬,斑点狗" value="${esc(companionConfig.dogPref)}"></div>`;
    }
    if (role === 'both') {
      html += '<div class="pt-field"><label>出发优先</label><select data-companion="departFirst">';
      html += `<option value="" ${!companionConfig.departFirst ? 'selected' : ''}>否（先排队上车，没车再自己出发）</option>`;
      html += `<option value="1" ${companionConfig.departFirst ? 'selected' : ''}>是（护主犬好了先出发邀人）</option>`;
      html += '</select></div>';
      html += '<div class="pt-note">上车时优先带车上还没有的犬种凑齐种类，自己的狗车上都有就随便带。需同时开「宠物旅行自动化」总开关和自动购买/货币开关。</div>';
    } else if (role === 'inviter') {
      html += '<div class="pt-note">出发狗歇够自动出发（食物不够按购买开关自动买），出发后自动邀请目标。需同时开「宠物旅行自动化」总开关和自动购买/货币开关。</div>';
    } else if (role === 'rider') {
      html += '<div class="pt-note">只接比熊/护主犬的车。比熊永不派（写进选狗优先的除外）；护主犬守护中或 20 点后不派，晚间自动回看护位刷礼盒。需同时开「宠物旅行自动化」总开关，建议开自动领结算/领信。</div>';
    }
    html += `<div class="pt-actions"><button class="pt-btn primary" data-action="save-companion" ${actionBusy ? 'disabled' : ''}>保存同游配置</button></div>`;
    html += '</div>';
    return html;
  }

  function renderInvitesTab() {
    if (!state) return '';
    const invites = state.invites || { sent: [], received: [] };
    let html = renderCompanionConfig();
    html += '<div class="pt-section"><h3>同游邀请</h3>';
    html += `<div class="pt-note">邀请码：${esc(state.inviteCode || '—')}${state.inviteDeadline ? `（邀请窗口至 ${fmtTime(state.inviteDeadline)}）` : ''}</div>`;
    html += '<h4>收到的邀请</h4>';
    if (!(invites.received || []).length) html += '<div class="pt-empty">暂无收到的同游邀请。</div>';
    else {
      html += '<div class="pt-list">';
      for (const inv of invites.received) {
        html += `<div class="pt-item"><div><b>${esc(inv.nickname || inv.uid)}</b><span class="pt-muted"> uid ${esc(inv.uid)} · 行程约 ${inv.durationMin || Math.round((inv.durationSec || 0) / 60)} 分钟</span></div><div class="pt-actions"><button class="pt-btn small primary" data-action="accept-invite" data-uid="${esc(inv.uid)}" data-code="${esc(inv.inviteCode || '')}" data-state="${esc(inv.state || '')}" ${actionBusy ? 'disabled' : ''}>带出行页选的狗接受</button></div></div>`;
      }
      html += '</div>';
    }
    html += '<h4>好友（uid 填到上方配置里）</h4>';
    const invitable = (invites.sent || []).filter((row) => Number(row.state) === 1);
    const traveling = (invites.sent || []).filter((row) => Number(row.state) === 3);
    const companions = (invites.sent || []).filter((row) => Number(row.state) === 6);
    if (!invitable.length && !traveling.length && !companions.length) html += '<div class="pt-empty">暂无好友邀请信息。</div>';
    else {
      html += '<div class="pt-list">';
      for (const row of invitable) html += `<div class="pt-item"><div><b>${esc(row.nickname || row.uid)}</b><span class="pt-muted"> uid ${esc(row.uid)} · Lv${row.level || ''}</span></div><button class="pt-btn small" data-action="send-invite" data-uid="${esc(row.uid)}" ${actionBusy ? 'disabled' : ''}>邀请同游</button></div>`;
      for (const row of traveling) html += `<div class="pt-item"><div><b>${esc(row.nickname || row.uid)}</b><span class="pt-muted"> uid ${esc(row.uid)}</span></div><div class="pt-item-state">旅行中${row.endTime ? `（预计 ${fmtTime(row.endTime)} 归家）` : ''}</div></div>`;
      for (const row of companions) html += `<div class="pt-item"><div><b>${esc(row.nickname || row.uid)}</b><span class="pt-muted"> uid ${esc(row.uid)}</span></div><div class="pt-item-state">已同行</div></div>`;
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function render() {
    if (disposed || !el) return;
    const acc = accountId();
    let html = '<div class="pt-panel">';
    html += '<div class="pt-head"><div><h2>川蜀纪行 · 宠物旅行</h2>';
    if (state && !state.error) {
      html += `<div class="pt-muted">${fmtTime(state.beginTime)} 至 ${fmtTime(state.endTime)}${state.active ? '' : '（活动未开始或已结束）'}</div>`;
    } else {
      html += '<div class="pt-muted">2026-12-11 17:00 至 2027-01-09 23:59</div>';
    }
    html += '</div>';
    html += `<div class="pt-head-actions"><button class="pt-btn" data-action="reload-plugin" ${loading || actionBusy ? 'disabled' : ''}>重启插件</button><button class="pt-btn" data-action="refresh" ${loading || actionBusy ? 'disabled' : ''}>${loading ? '刷新中…' : '刷新'}</button></div></div>`;

    if (!acc) {
      html += '<div class="pt-empty">未选择账号：请先在面板左上角选择一个已登录的账号。</div>';
      el.innerHTML = html + '</div>';
      bindEvents();
      return;
    }
    if (loading && !state) {
      html += '<div class="pt-empty">旅行状态读取中…</div>';
      el.innerHTML = html + '</div>';
      bindEvents();
      return;
    }
    if (state && state.error) {
      html += `<div class="pt-error">读取失败：${esc(state.error)}<div class="pt-muted">可能是账号未运行、插件 worker 转发未装（见 host-patch/worker.js.snippet），或服务端暂不可用。点刷新重试。</div></div>`;
      el.innerHTML = html + '</div>';
      bindEvents();
      return;
    }
    if (!state) {
      html += '<div class="pt-empty">暂无数据，点刷新读取。</div>';
      el.innerHTML = html + '</div>';
      bindEvents();
      return;
    }
    if (!state.active) {
      html += '<div class="pt-empty">川蜀纪行活动不在有效期内（2026-12-11 17:00 至 2027-01-09 23:59），页面只展示上次读到的状态，自动化已停跑。</div>';
    }

    html += '<div class="pt-tabs">';
    html += tabButton('trip', '出行');
    html += tabButton('map', '地图');
    html += tabButton('diaries', '日记');
    html += tabButton('cards', '明信片');
    html += tabButton('pass', '战令');
    html += tabButton('invites', '同游');
    html += '</div>';

    if (activeTab === 'trip') html += renderTripTab();
    else if (activeTab === 'map') html += renderMapTab();
    else if (activeTab === 'diaries') html += renderDiariesTab();
    else if (activeTab === 'cards') html += renderCardsTab();
    else if (activeTab === 'pass') html += renderPassTab();
    else if (activeTab === 'invites') html += renderInvitesTab();

    html += `<div class="pt-foot"><span class="pt-muted">数据来自服务端实时读取；写操作与自动化共用同一套校验。</span><button class="pt-btn small" data-action="tick" ${actionBusy ? 'disabled' : ''}>手动跑一轮自动化</button></div>`;
    html += '</div>';
    el.innerHTML = html;
    bindEvents();
  }

  function bindEvents() {
    if (!el) return;
    el.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });
    el.querySelectorAll('[data-field]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const field = sel.getAttribute('data-field');
        if (field === 'dog') selectedDogId = sel.value;
        else if (field === 'food') selectedFoodId = sel.value;
        else if (field === 'toy') selectedToyId = sel.value;
      });
    });
    el.querySelectorAll('[data-companion]').forEach((input) => {
      const key = input.getAttribute('data-companion');
      input.addEventListener('input', () => { companionConfig[key] = input.value; });
      input.addEventListener('change', () => {
        companionConfig[key] = input.value;
        if (key === 'role') render();
      });
      input.addEventListener('focus', () => { companionEditing = true; });
      input.addEventListener('blur', () => { companionEditing = false; });
    });
    el.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-action');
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
          void doAction('购买行囊食物', () => callApi('/api/activity/pet-travel/food/buy', {
            method: 'POST',
            body: JSON.stringify({ goodsId: food.shop.goods_id, count: 1 }),
          }));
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
          // 接受邀请没有单独方法：带同游字段出发即上车，只用出行页选的狗。
          // 乘客不带 food/toy（行囊是车主的，带了报 1049001），
          // companionFlag 填邀请 state（填 1 报 1049018），2026-12-25 抓包。
          if (!selectedDogId) { toast('先在出行页选好宠物犬再接受', 'error'); return; }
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
          return;
        }
      });
    });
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
