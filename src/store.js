const fs = require('fs');
const path = require('path');

const SUBSCRIBERS_FILE = path.join(__dirname, '..', 'subscribers.json');
const SCHEDULES_FILE = path.join(__dirname, '..', 'schedules.json');

function readJson(filePath, defaultValue) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2));
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return defaultValue;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// 舊格式（字串陣列）自動升級成物件陣列
function migrateSubscribers(raw) {
  return raw.map(item =>
    typeof item === 'string'
      ? { userId: item, displayName: '未知用戶', pictureUrl: null, subscribedAt: null }
      : item
  );
}

function getSubscribers() {
  const raw = readJson(SUBSCRIBERS_FILE, []);
  return migrateSubscribers(raw);
}

function getSubscriberIds() {
  return getSubscribers().map(s => s.userId);
}

function addSubscriber(profile) {
  // profile: { userId, displayName, pictureUrl }
  const subscribers = getSubscribers();
  const exists = subscribers.find(s => s.userId === profile.userId);
  if (exists) {
    // 更新最新資料
    Object.assign(exists, { displayName: profile.displayName, pictureUrl: profile.pictureUrl });
    writeJson(SUBSCRIBERS_FILE, subscribers);
    return false;
  }
  subscribers.push({
    userId: profile.userId,
    displayName: profile.displayName || '未知用戶',
    pictureUrl: profile.pictureUrl || null,
    subscribedAt: new Date().toISOString(),
  });
  writeJson(SUBSCRIBERS_FILE, subscribers);
  return true;
}

function removeSubscriber(userId) {
  const subscribers = getSubscribers();
  const filtered = subscribers.filter(s => s.userId !== userId);
  if (filtered.length !== subscribers.length) {
    writeJson(SUBSCRIBERS_FILE, filtered);
    return true;
  }
  return false;
}

function getCustomSchedules() {
  return readJson(SCHEDULES_FILE, []);
}

function saveCustomSchedules(schedules) {
  writeJson(SCHEDULES_FILE, schedules);
}

module.exports = {
  getSubscribers,
  getSubscriberIds,
  addSubscriber,
  removeSubscriber,
  getCustomSchedules,
  saveCustomSchedules,
};
