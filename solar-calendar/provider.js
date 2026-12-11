/**
 * 节令日历插件 - 主进程数据函数：把 worker 侧已归一化的
 * SolarTermsV2 状态（services/activity 的 getSolarTermsV2Info）
 * 投影成日历页视图模型：时间轴顺序、当前节令、两类奖励状态。
 * 只读，不做任何领取/答题动作（自动化在宿主 worker 内已有）。
 * host 由宿主注入：{ callWorkerApi, resolveAccountId, ... }。
 */

// 节点背景图（按节令名匹配）：图片随插件包放在 frontend/backgrounds/
// 下，由宿主插件静态服务对外（/plugins/<slug>/frontend/...）。只有
// 游戏里有独立背景层的节点才有图（小雪为远景+近景两层合成）；其余
// 节点是 Spine 多层动画、无独立背景图，缺省空串 = 奶油田园底色形态。
const EVENT_BACKGROUNDS = {
    '夏至': '/plugins/solar-calendar/frontend/backgrounds/xiazhi.jpg',
    '小暑': '/plugins/solar-calendar/frontend/backgrounds/xiaoshu.jpg',
    '七夕': '/plugins/solar-calendar/frontend/backgrounds/qixi.jpg',
    '白露': '/plugins/solar-calendar/frontend/backgrounds/bailu.jpg',
    '小雪': '/plugins/solar-calendar/frontend/backgrounds/xiaoxue.jpg',
    '冬至': '/plugins/solar-calendar/frontend/backgrounds/dongzhi.jpg',
    '小寒': '/plugins/solar-calendar/frontend/backgrounds/xiaohan.jpg',
    '腊八': '/plugins/solar-calendar/frontend/backgrounds/laba.jpg',
    '大寒': '/plugins/solar-calendar/frontend/backgrounds/dahan.jpg'
};

function toNum(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
}

function slimRewards(rewards) {
    return (Array.isArray(rewards) ? rewards : []).map(item => ({
        itemId: toNum(item?.itemId),
        name: String(item?.name || item?.itemName || ''),
        count: Math.max(0, toNum(item?.count ?? item?.itemCount)),
        image: String(item?.image || '')
    })).filter(item => item.name || item.itemId > 0);
}

/** 单份奖励的状态：已领 > 可领 > 未到（窗口未开） > 已过期（窗口已过未领）。 */
function rewardState({ claimed, obtainable, startTime, serverTime }) {
    if (claimed) return 'claimed';
    if (obtainable) return 'claimable';
    if (startTime > serverTime) return 'upcoming';
    return 'missed';
}

/**
 * 把 getSolarTermsV2Info 的归一化结果投影成日历视图模型（纯函数）。
 * events 按窗口开始时间升序（时间轴：已过在上、未到在下）；当前
 * 节令优先取窗口开放中的节点，没有开放窗口时取最近一个已到达的
 * 节点（与游戏日历页高亮口径一致），全部未到时无当前节令。
 */
function projectSolarCalendar(info) {
    const serverTime = toNum(info?.serverTime);
    const rawEvents = Array.isArray(info?.events) ? info.events : [];
    const events = rawEvents
        .filter(ev => toNum(ev?.id) > 0)
        .map((ev) => {
            const startTime = toNum(ev?.startTime);
            const endTime = toNum(ev?.endTime);
            const phase = startTime > serverTime
                ? 'future'
                : (endTime > 0 && endTime < serverTime ? 'past' : 'present');
            return {
                id: toNum(ev.id),
                name: String(ev?.name || `节令 ${toNum(ev.id)}`),
                startTime,
                endTime,
                phase,
                isCurrent: false,
                daysUntil: phase === 'future' && startTime > serverTime
                    ? Math.max(1, Math.ceil((startTime - serverTime) / 86400))
                    : 0,
                background: EVENT_BACKGROUNDS[String(ev?.name || '')] || '',
                arrival: {
                    state: rewardState({
                        claimed: !!ev?.directClaimed,
                        obtainable: !!ev?.canClaim,
                        startTime,
                        serverTime
                    }),
                    rewards: slimRewards(ev?.rewards)
                },
                quiz: {
                    state: rewardState({
                        claimed: !!ev?.quizClaimed,
                        obtainable: !!ev?.open && !ev?.quizClaimed,
                        startTime,
                        serverTime
                    }),
                    wrongToday: !!ev?.quizWrongToday,
                    rewards: slimRewards(ev?.questionRewards)
                }
            };
        })
        .sort((a, b) => (a.startTime || Number.MAX_SAFE_INTEGER) - (b.startTime || Number.MAX_SAFE_INTEGER));

    let current = events.find(ev => ev.phase === 'present') || null;
    if (!current) {
        const arrived = events.filter(ev => ev.phase === 'past');
        current = arrived.length ? arrived[arrived.length - 1] : null;
    }
    if (current) current.isCurrent = true;

    return {
        serverTime,
        currentEventId: current ? current.id : 0,
        currentName: current ? current.name : '',
        events
    };
}

function createSolarCalendarProvider(deps = {}) {
    const { callWorkerApi, resolveAccountId } = deps;
    return {
        async getSolarCalendar(ref) {
            const accountId = typeof resolveAccountId === 'function'
                ? resolveAccountId(ref)
                : String(ref || '');
            const info = await callWorkerApi(accountId, 'getSolarTermsV2Info');
            return projectSolarCalendar(info);
        }
    };
}

module.exports = { createSolarCalendarProvider, projectSolarCalendar, EVENT_BACKGROUNDS };
