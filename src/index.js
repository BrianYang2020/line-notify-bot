require('dotenv').config();
const express = require('express');
const { middleware, Client } = require('@line/bot-sdk');
const path = require('path');
const multer = require('multer');
const webhookRouter = require('./webhook');
const { initScheduler } = require('./scheduler');
const { getSubscribers, getSubscriberIds } = require('./store');
const { registerAdminRoutes } = require('./admin');
const { buildBroadcastCard, buildImageMessage, buildLinkCard } = require('./handlers/message');

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', 'uploads'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + ext);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('只允許上傳圖片'));
  },
});

const config = {
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
  channelSecret: process.env.CHANNEL_SECRET,
};

const client = new Client(config);
const app = express();

app.post('/webhook', middleware(config), webhookRouter(client));

app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

async function doBroadcast(lineMessage, targetIds) {
  const ids = targetIds && targetIds.length > 0 ? targetIds : getSubscriberIds();
  if (ids.length === 0) return { sent: 0, failed: 0, empty: true };
  const results = await Promise.allSettled(
    ids.map(userId => client.pushMessage(userId, lineMessage))
  );
  return {
    sent: results.filter(r => r.status === 'fulfilled').length,
    failed: results.filter(r => r.status === 'rejected').length,
    total: ids.length,
  };
}

// 文字 / 圖片 / 連結卡片廣播（支援 targetIds 指定對象）
app.post('/broadcast', async (req, res) => {
  const { type = 'text', message, title, description, url, imageUrl, targetIds } = req.body;

  let lineMessage;
  if (type === 'text') {
    if (!message) return res.status(400).json({ error: '缺少 message 欄位' });
    lineMessage = buildBroadcastCard(message);
  } else if (type === 'image') {
    if (!imageUrl) return res.status(400).json({ error: '缺少 imageUrl 欄位' });
    lineMessage = buildImageMessage(imageUrl);
  } else if (type === 'link') {
    if (!url) return res.status(400).json({ error: '缺少 url 欄位' });
    lineMessage = buildLinkCard({ title, description, url, imageUrl });
  } else {
    return res.status(400).json({ error: '不支援的訊息類型' });
  }

  const result = await doBroadcast(lineMessage, targetIds);
  if (result.empty) return res.json({ success: true, sent: 0, message: '目前沒有訂閱者' });
  res.json({ success: true, ...result });
});

// 上傳圖片並取得公開網址（供封面圖使用）
app.post('/upload/image', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: '請上傳圖片' });

  const ngrokInfo = await require('./admin').getNgrokInfo();
  if (!ngrokInfo.active) return res.status(503).json({ error: 'ngrok 未啟動，無法產生公開圖片網址' });

  const imageUrl = `${ngrokInfo.url}/uploads/${req.file.filename}`;
  res.json({ success: true, imageUrl });
});

// 圖片上傳廣播 (可帶 targetIds 指定收件人,不帶則發送給全部訂閱者)
app.post('/broadcast/upload', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: '請上傳圖片' });

  const ngrokInfo = await require('./admin').getNgrokInfo();
  if (!ngrokInfo.active) return res.status(503).json({ error: 'ngrok 未啟動，無法產生公開圖片網址' });

  // multipart form 把陣列當字串送來,需要 JSON.parse;直接傳陣列的也支援
  let targetIds = req.body.targetIds;
  if (typeof targetIds === 'string') {
    try { targetIds = JSON.parse(targetIds); } catch { targetIds = [targetIds]; }
  }

  const imageUrl = `${ngrokInfo.url}/uploads/${req.file.filename}`;
  const lineMessage = buildImageMessage(imageUrl);

  const result = await doBroadcast(lineMessage, targetIds);
  if (result.empty) return res.json({ success: true, sent: 0, message: '目前沒有訂閱者' });
  res.json({ success: true, ...result, imageUrl });
});

// 排程管理 API
const schedulerManager = require('./scheduler');

app.get('/schedules', (req, res) => {
  res.json(schedulerManager.getSchedules());
});

app.post('/schedules', (req, res) => {
  const { cron, message } = req.body;
  if (!cron || !message) return res.status(400).json({ error: '缺少 cron 或 message 欄位' });

  const schedule = schedulerManager.addSchedule(client, { cron, message });
  res.json({ success: true, schedule });
});

app.delete('/schedules/:id', (req, res) => {
  const removed = schedulerManager.removeSchedule(req.params.id);
  if (!removed) return res.status(404).json({ error: '找不到該排程' });
  res.json({ success: true });
});

registerAdminRoutes(app, client);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`LINE Bot 已啟動，監聽 port ${PORT}`);
  console.log(`管理後台：http://localhost:${PORT}/admin`);
  initScheduler(client);
});
