const cron = require('node-cron');
const { getSubscribers, getCustomSchedules, saveCustomSchedules } = require('./store');
const { buildBroadcastCard } = require('./handlers/message');

const activeTasks = new Map();

function getTaipeiDate() {
  return new Date().toLocaleDateString('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
}

function getWeekMessage() {
  const date = new Date().toLocaleDateString('zh-TW', {
    timeZone: 'Asia/Taipei',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  return `📅 本週提醒\n\n${date}\n\n新的一週開始了，祝您工作順利、心情愉快！`;
}

async function pushToAll(client, message) {
  const subscribers = getSubscribers();
  if (subscribers.length === 0) return;

  const msg = buildBroadcastCard(message);
  await Promise.allSettled(
    subscribers.map(userId => client.pushMessage(userId, msg))
  );
}

function scheduleTask(client, id, cronExpr, message) {
  if (activeTasks.has(id)) {
    activeTasks.get(id).stop();
  }

  const task = cron.schedule(cronExpr, () => {
    const text = typeof message === 'function' ? message() : message;
    console.log(`[排程] 執行 ${id}: ${text}`);
    pushToAll(client, text).catch(console.error);
  }, { timezone: 'Asia/Taipei' });

  activeTasks.set(id, task);
  return task;
}

function initScheduler(client) {
  // 每天早上 09:00 早安推播
  scheduleTask(client, 'daily-morning', '0 9 * * *', () =>
    `☀️ 早安！今天是 ${getTaipeiDate()}\n\n祝您有個美好的一天！`
  );

  // 每週一 08:30 本週提醒
  scheduleTask(client, 'weekly-monday', '30 8 * * 1', getWeekMessage);

  // 讀取自訂排程
  const customs = getCustomSchedules();
  customs.forEach(s => {
    if (cron.validate(s.cron)) {
      scheduleTask(client, s.id, s.cron, s.message);
    }
  });

  console.log(`[排程] 已啟動 ${activeTasks.size} 個排程`);
}

function getSchedules() {
  const builtin = [
    { id: 'daily-morning', cron: '0 9 * * *', message: '每天早安推播', type: 'builtin' },
    { id: 'weekly-monday', cron: '30 8 * * 1', message: '每週一提醒', type: 'builtin' },
  ];
  const customs = getCustomSchedules().map(s => ({ ...s, type: 'custom' }));
  return [...builtin, ...customs];
}

function addSchedule(client, { cron: cronExpr, message }) {
  if (!cron.validate(cronExpr)) {
    throw new Error('無效的 cron 表達式');
  }

  const id = `custom-${Date.now()}`;
  const schedule = { id, cron: cronExpr, message };

  const customs = getCustomSchedules();
  customs.push(schedule);
  saveCustomSchedules(customs);

  scheduleTask(client, id, cronExpr, message);
  return schedule;
}

function removeSchedule(id) {
  if (id === 'daily-morning' || id === 'weekly-monday') {
    return false;
  }

  const customs = getCustomSchedules();
  const idx = customs.findIndex(s => s.id === id);
  if (idx === -1) return false;

  customs.splice(idx, 1);
  saveCustomSchedules(customs);

  if (activeTasks.has(id)) {
    activeTasks.get(id).stop();
    activeTasks.delete(id);
  }

  return true;
}

module.exports = { initScheduler, getSchedules, addSchedule, removeSchedule };
