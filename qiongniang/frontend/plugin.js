/**
 * 琼酿换万金插件前端（自包含 ES 模块）。
 * 页面口径：今日种子 / 我的材料分开显示，带黑布林持有量与金豆豆
 * 余额，不显示保底单价。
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

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function mount(el) {
  let disposed = false;
  let state = null;
  let loading = false;
  let busy = '';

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
    try { body = await res.json(); } catch { /* 非 JSON 按失败 */ }
    if (!res.ok || !body || body.ok === false) {
      throw new Error((body && (body.error || body.message)) || `请求失败 ${res.status}`);
    }
    return body.data;
  }

  async function refresh() {
    if (disposed || loading || !accountId()) { render(); return; }
    loading = true;
    render();
    try {
      state = await callApi('/api/activity/qiongniang');
    } catch (error) {
      toast(error.message || '加载失败', 'error');
    } finally {
      loading = false;
      if (!disposed) render();
    }
  }

  async function act(kind, path, okText) {
    if (busy) return;
    busy = kind;
    render();
    try {
      const data = await callApi(path, { method: 'POST', body: '{}' });
      toast(okText(data), 'success');
    } catch (error) {
      toast(error.message || '操作失败', 'error');
    } finally {
      busy = '';
      await refresh();
    }
  }

  function render() {
    if (disposed) return;
    if (!accountId()) {
      el.innerHTML = '<div class="qn-wrap"><div class="qn-card">请先选择账号</div></div>';
      return;
    }
    if (loading && !state) {
      el.innerHTML = '<div class="qn-wrap"><div class="qn-card">加载中…</div></div>';
      return;
    }
    const s = state || {};
    const brewText = s.finished
      ? '酿造已完成，待出售'
      : s.started
        ? `酿造中：第 ${esc(s.currentRound)} / ${esc(s.maxRounds)} 轮`
        : '尚未开始酿造';
    el.innerHTML = `
      <div class="qn-wrap">
        <div class="qn-card">
          <div class="qn-title">今日种子</div>
          <div class="qn-row"><span>黑布林种子 ×${esc(s.seedCount || 24)}</span>
            <span>${s.seedClaimed ? '今日已领取' : '今日未领取'}</span></div>
          <button class="qn-btn" data-act="claim" ${s.seedClaimed || busy ? 'disabled' : ''}>
            ${busy === 'claim' ? '领取中…' : '领取今日种子'}</button>
        </div>
        <div class="qn-card">
          <div class="qn-title">我的材料</div>
          <div class="qn-row"><span>黑布林</span><span>×${esc(s.fruitBalance || 0)}</span></div>
          <div class="qn-row"><span>金豆豆</span><span>×${esc(s.rewardBalance || 0)}</span></div>
          <div class="qn-row"><span>酿造进度</span><span>${esc(brewText)}</span></div>
          <button class="qn-btn" data-act="brew" ${busy ? 'disabled' : ''}>
            ${busy === 'brew' ? '酿造中…' : '全选投入酿造并分享出售'}</button>
          <div class="qn-muted">自动化开关在设置「日常与活动」：每天自动领种子 / 自动酿造出售，默认开。自动酿造攒满 20 个再投入（小批量逐轮取整会吃掉加成），活动最后一天清仓；手动按钮立即酿造。</div>
        </div>
      </div>`;
    el.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.act === 'claim') {
          void act('claim', '/api/activity/qiongniang/seed/claim',
            (d) => (d && d.alreadyClaimed ? '今日种子已经领取' : '黑布林种子领取成功'));
        } else {
          void act('brew', '/api/activity/qiongniang/brew-sell',
            (d) => ((d && d.actions && d.actions.length) ? d.actions.join('；') : '没有可酿造的黑布林'));
        }
      });
    });
  }

  void refresh();
  return {
    unmount() { disposed = true; },
  };
}

export default { mount };
