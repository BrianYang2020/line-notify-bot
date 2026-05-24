const http = require('http');
const { getSubscribers, getCustomSchedules } = require('./store');

function getNgrokInfo() {
  return new Promise(resolve => {
    http.get('http://localhost:4040/api/tunnels', res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const tunnel = json.tunnels?.find(t => t.proto === 'https');
          resolve(tunnel
            ? { active: true, url: tunnel.public_url, webhookUrl: tunnel.public_url + '/webhook' }
            : { active: false }
          );
        } catch {
          resolve({ active: false });
        }
      });
    }).on('error', () => resolve({ active: false }));
  });
}

function getStats() {
  const subscribers = getSubscribers();
  return {
    total: subscribers.length,
    subscribers,
  };
}

function registerAdminRoutes(app, client) {
  // 狀態 API
  app.get('/api/status', async (req, res) => {
    const ngrok = await getNgrokInfo();
    const stats = getStats();
    res.json({
      bot: { active: true, port: process.env.PORT || 3000 },
      ngrok,
      stats,
      schedules: getCustomSchedules(),
    });
  });

  // 訂閱統計
  app.get('/api/stats', (req, res) => {
    res.json(getStats());
  });

  // 管理後台 HTML
  app.get('/admin', (req, res) => {
    res.send(buildAdminHtml());
  });
}

function buildAdminHtml() {
  return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LINE Bot 管理後台</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f0f2f5; color: #333; }

    .navbar {
      background: #06C755;
      color: white;
      padding: 16px 24px;
      display: flex;
      align-items: center;
      gap: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    }
    .navbar h1 { font-size: 18px; font-weight: 700; }
    .navbar .subtitle { font-size: 13px; opacity: 0.85; }

    .container { max-width: 960px; margin: 0 auto; padding: 24px 16px; display: grid; gap: 20px; }

    .card {
      background: white;
      border-radius: 12px;
      padding: 20px 24px;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
    }
    .card-title {
      font-size: 15px;
      font-weight: 700;
      color: #555;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .status-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }
    .stat-box {
      background: #f8f9fa;
      border-radius: 10px;
      padding: 16px;
      text-align: center;
    }
    .stat-value { font-size: 32px; font-weight: 800; }
    .stat-label { font-size: 12px; color: #888; margin-top: 4px; }
    .stat-green .stat-value { color: #06C755; }
    .stat-blue .stat-value { color: #1890ff; }
    .stat-orange .stat-value { color: #fa8c16; }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }
    .badge-green { background: #e6f7ee; color: #06C755; }
    .badge-red { background: #fff1f0; color: #ff4d4f; }
    .badge-gray { background: #f5f5f5; color: #999; }

    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .dot-green { background: #06C755; animation: pulse 2s infinite; }
    .dot-red { background: #ff4d4f; }
    .dot-gray { background: #ccc; }
    @keyframes pulse {
      0%, 100% { opacity: 1; } 50% { opacity: 0.4; }
    }

    .ngrok-url {
      background: #f6ffed;
      border: 1px solid #b7eb8f;
      border-radius: 8px;
      padding: 12px 16px;
      font-family: monospace;
      font-size: 13px;
      color: #389e0d;
      word-break: break-all;
      margin-top: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .ngrok-warn {
      background: #fff7e6;
      border: 1px solid #ffd591;
      border-radius: 8px;
      padding: 12px 16px;
      font-size: 13px;
      color: #d46b08;
      margin-top: 12px;
    }

    textarea, input[type=text] {
      width: 100%;
      border: 1.5px solid #e0e0e0;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 14px;
      resize: vertical;
      transition: border-color .2s;
      font-family: inherit;
    }
    textarea:focus, input[type=text]:focus {
      outline: none;
      border-color: #06C755;
    }
    textarea { min-height: 90px; }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 10px 20px;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: opacity .15s, transform .1s;
    }
    .btn:hover { opacity: 0.85; }
    .btn:active { transform: scale(0.97); }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; transform: none; }
    .btn-green { background: #06C755; color: white; }
    .btn-blue { background: #1890ff; color: white; }
    .btn-red { background: #ff4d4f; color: white; }
    .btn-gray { background: #f5f5f5; color: #555; }

    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 12px; font-weight: 600; color: #777; }

    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      padding: 12px 20px;
      border-radius: 10px;
      color: white;
      font-size: 14px;
      font-weight: 500;
      opacity: 0;
      transform: translateY(10px);
      transition: all .25s;
      z-index: 9999;
      pointer-events: none;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    .toast-success { background: #06C755; }
    .toast-error { background: #ff4d4f; }

    .schedule-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .schedule-table th {
      text-align: left;
      padding: 8px 12px;
      background: #fafafa;
      color: #888;
      font-weight: 600;
      border-bottom: 1px solid #f0f0f0;
    }
    .schedule-table td { padding: 10px 12px; border-bottom: 1px solid #f0f0f0; }
    .schedule-table tr:last-child td { border-bottom: none; }
    .schedule-table .builtin td { color: #aaa; }
    code {
      background: #f5f5f5;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 12px;
      font-family: monospace;
    }

    .subscribers-list {
      max-height: 160px;
      overflow-y: auto;
      margin-top: 8px;
    }
    .subscriber-item {
      font-family: monospace;
      font-size: 12px;
      color: #666;
      padding: 4px 0;
      border-bottom: 1px solid #f5f5f5;
    }

    .section-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .refresh-btn { font-size: 12px; color: #06C755; cursor: pointer; background: none; border: none; font-weight: 600; }
    .refresh-btn:hover { text-decoration: underline; }

    .subscriber-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1.5px solid #f0f0f0;
      margin-bottom: 8px;
      cursor: pointer;
      transition: border-color .15s, background .15s;
      user-select: none;
    }
    .subscriber-card:hover { border-color: #b7eb8f; background: #f6ffed; }
    .subscriber-card.selected { border-color: #06C755; background: #f6ffed; }
    .subscriber-avatar {
      width: 40px; height: 40px;
      border-radius: 50%;
      object-fit: cover;
      background: #f0f0f0;
      flex-shrink: 0;
    }
    .subscriber-avatar-placeholder {
      width: 40px; height: 40px;
      border-radius: 50%;
      background: #e8e8e8;
      display: flex; align-items: center; justify-content: center;
      font-size: 18px;
      flex-shrink: 0;
    }
    .subscriber-info { flex: 1; min-width: 0; }
    .subscriber-name { font-size: 14px; font-weight: 600; color: #333; }
    .subscriber-id { font-size: 11px; color: #bbb; font-family: monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .subscriber-date { font-size: 11px; color: #ccc; }
    .subscriber-check {
      width: 20px; height: 20px;
      border: 2px solid #ddd;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      transition: all .15s;
    }
    .subscriber-card.selected .subscriber-check {
      background: #06C755;
      border-color: #06C755;
      color: white;
    }

    .tab-btn {
      padding: 8px 16px;
      border: 1.5px solid #e0e0e0;
      border-radius: 20px;
      background: white;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      color: #888;
      transition: all .15s;
    }
    .tab-btn:hover { border-color: #06C755; color: #06C755; }
    .tab-btn.active { background: #06C755; border-color: #06C755; color: white; }

    @media (max-width: 600px) {
      .status-grid { grid-template-columns: 1fr 1fr; }
      .form-row { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>

<div class="navbar">
  <div>
    <div class="h1" style="font-size:18px;font-weight:700">LINE Bot 管理後台</div>
    <div class="subtitle">本地控制台 · 自動每 30 秒更新</div>
  </div>
  <div style="margin-left:auto">
    <span id="last-updated" style="font-size:12px;opacity:0.7"></span>
  </div>
</div>

<div class="container">

  <!-- 狀態總覽 -->
  <div class="card">
    <div class="section-row">
      <div class="card-title">📊 狀態總覽</div>
      <button class="refresh-btn" onclick="loadStatus()">↻ 立即更新</button>
    </div>
    <div class="status-grid">
      <div class="stat-box stat-green">
        <div class="stat-value" id="stat-subscribers">-</div>
        <div class="stat-label">訂閱者</div>
      </div>
      <div class="stat-box">
        <div style="margin-bottom:8px">
          <span class="badge" id="badge-bot">
            <span class="dot dot-gray"></span> 檢查中
          </span>
        </div>
        <div class="stat-label">Bot 狀態</div>
      </div>
      <div class="stat-box">
        <div style="margin-bottom:8px">
          <span class="badge" id="badge-ngrok">
            <span class="dot dot-gray"></span> 檢查中
          </span>
        </div>
        <div class="stat-label">ngrok 狀態</div>
      </div>
    </div>
    <div id="ngrok-url-box"></div>
  </div>

  <!-- 發送訊息 -->
  <div class="card">
    <div class="card-title">📨 發送廣播訊息</div>

    <!-- 類型切換 -->
    <div class="type-tabs" style="display:flex;gap:8px;margin-bottom:20px">
      <button class="tab-btn active" onclick="switchTab('text')" id="tab-text">💬 文字</button>
      <button class="tab-btn" onclick="switchTab('image')" id="tab-image">🖼️ 圖片</button>
      <button class="tab-btn" onclick="switchTab('link')" id="tab-link">🔗 連結卡片</button>
    </div>

    <!-- 文字模式 -->
    <div id="panel-text">
      <textarea id="broadcast-msg" placeholder="輸入要發送給所有訂閱者的訊息內容..."></textarea>
    </div>

    <!-- 圖片模式 -->
    <div id="panel-image" style="display:none">
      <div class="form-row" style="margin-bottom:12px">
        <div class="form-group">
          <label>圖片網址（HTTPS）</label>
          <input type="text" id="img-url" placeholder="https://example.com/image.jpg">
        </div>
        <div class="form-group">
          <label>或從電腦上傳圖片</label>
          <input type="file" id="img-file" accept="image/*" style="font-size:13px;padding:6px 0">
        </div>
      </div>
      <div id="img-preview-box" style="margin-bottom:12px;display:none">
        <img id="img-preview" style="max-height:160px;border-radius:8px;border:1px solid #eee">
      </div>
      <div style="font-size:12px;color:#aaa">支援 JPG、PNG、GIF，最大 10MB。圖片網址必須為 HTTPS。</div>
    </div>

    <!-- 連結卡片模式 -->
    <div id="panel-link" style="display:none">
      <div class="form-row">
        <div class="form-group">
          <label>標題 *</label>
          <input type="text" id="link-title" placeholder="卡片標題">
        </div>
        <div class="form-group">
          <label>連結網址 *</label>
          <input type="text" id="link-url" placeholder="https://example.com">
        </div>
      </div>
      <div class="form-group" style="margin-bottom:12px">
        <label>描述文字（選填）</label>
        <input type="text" id="link-desc" placeholder="補充說明">
      </div>
      <div class="form-group" style="margin-bottom:8px">
        <label>封面圖片（選填）</label>
        <div style="display:flex;gap:8px;align-items:center">
          <input type="text" id="link-img" placeholder="https://example.com/cover.jpg" style="flex:1">
          <label class="btn btn-gray" style="padding:9px 14px;cursor:pointer;white-space:nowrap;margin:0">
            📁 上傳
            <input type="file" id="link-img-file" accept="image/*" style="display:none">
          </label>
        </div>
        <div id="link-img-uploading" style="font-size:12px;color:#06C755;display:none;margin-top:4px">上傳中...</div>
      </div>
      <div id="link-img-preview-box" style="margin-bottom:12px;display:none">
        <img id="link-img-preview" style="max-height:120px;border-radius:8px;border:1px solid #eee">
        <div style="font-size:11px;color:#aaa;margin-top:4px">建議尺寸：1024×673px（比例 20:13）</div>
      </div>
      <div style="font-size:12px;color:#aaa">
        連結卡片底部會顯示「開啟連結」綠色按鈕。<br>
        封面圖建議 <strong>1024×673px</strong>，JPG/PNG，10MB 以內。
      </div>
    </div>

    <div style="display:flex;align-items:center;gap:12px;margin-top:16px">
      <button class="btn btn-green" id="broadcast-btn" onclick="sendBroadcast()">
        ▶ 立即發送
      </button>
      <span id="broadcast-note" style="font-size:13px;color:#999"></span>
    </div>
  </div>

  <!-- 排程管理 -->
  <div class="card">
    <div class="card-title">⏰ 排程管理</div>

    <div class="form-row" style="margin-bottom:16px">
      <div class="form-group">
        <label>CRON 表達式</label>
        <input type="text" id="cron-expr" placeholder="例：0 9 * * *（每天 09:00）">
      </div>
      <div class="form-group">
        <label>訊息內容</label>
        <input type="text" id="cron-msg" placeholder="排程發送的訊息">
      </div>
    </div>

    <div style="margin-bottom:20px;display:flex;gap:8px;align-items:center">
      <button class="btn btn-blue" onclick="addSchedule()">+ 新增排程</button>
      <span style="font-size:12px;color:#aaa">時區：Asia/Taipei</span>
    </div>

    <div id="cron-hint" style="font-size:12px;color:#bbb;margin-bottom:16px">
      常用：<code>0 9 * * *</code> 每天09:00　<code>30 8 * * 1</code> 週一08:30　<code>* * * * *</code> 每分鐘（測試用）
    </div>

    <table class="schedule-table" id="schedule-table">
      <thead>
        <tr>
          <th>CRON</th>
          <th>說明</th>
          <th>訊息</th>
          <th>類型</th>
          <th></th>
        </tr>
      </thead>
      <tbody id="schedule-tbody">
        <tr><td colspan="5" style="text-align:center;color:#ccc;padding:20px">載入中...</td></tr>
      </tbody>
    </table>
  </div>

  <!-- 訂閱者名單 -->
  <div class="card">
    <div class="section-row">
      <div class="card-title">👥 訂閱者名單</div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="refresh-btn" onclick="selectAll(true)">全選</button>
        <span style="color:#ddd">|</span>
        <button class="refresh-btn" onclick="selectAll(false)">取消全選</button>
        <span style="color:#ddd">|</span>
        <button class="refresh-btn" onclick="loadStatus()">↻ 更新</button>
      </div>
    </div>
    <div id="recipient-mode-hint" style="font-size:12px;color:#06C755;margin-bottom:12px;display:none">
      ✅ 已選取 <span id="selected-count">0</span> 人，發送將只寄給選取的人
    </div>
    <div id="subscriber-list-box">
      <div style="color:#ccc;font-size:13px">載入中...</div>
    </div>
  </div>

</div>

<div class="toast" id="toast"></div>

<script>
let ngrokActive = false;

function imgFallback(img) {
  img.style.display = 'none';
  var ph = document.getElementById(img.dataset.ph);
  if (ph) ph.style.display = 'flex';
}

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast toast-' + type + ' show';
  setTimeout(() => t.classList.remove('show'), 3000);
}

async function loadStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();

    // 訂閱者數
    document.getElementById('stat-subscribers').textContent = data.stats.total;

    // Bot 狀態
    const botBadge = document.getElementById('badge-bot');
    botBadge.className = 'badge badge-green';
    botBadge.innerHTML = '<span class="dot dot-green"></span> 運行中';

    // ngrok 狀態
    const ngrokBadge = document.getElementById('badge-ngrok');
    ngrokActive = data.ngrok.active;
    if (data.ngrok.active) {
      ngrokBadge.className = 'badge badge-green';
      ngrokBadge.innerHTML = '<span class="dot dot-green"></span> 已連線';
      document.getElementById('ngrok-url-box').innerHTML =
        '<div class="ngrok-url">' +
        '<span>🔗 Webhook：' + data.ngrok.webhookUrl + '</span>' +
        '<button class="btn btn-gray" style="padding:4px 10px;font-size:12px" onclick="copyUrl(\\'' + data.ngrok.webhookUrl + '\\')">複製</button>' +
        '</div>';
    } else {
      ngrokBadge.className = 'badge badge-red';
      ngrokBadge.innerHTML = '<span class="dot dot-red"></span> 未連線';
      document.getElementById('ngrok-url-box').innerHTML =
        '<div class="ngrok-warn">⚠️ ngrok 未啟動，無法接收 LINE 訊息。請在終端機執行：<br><code style="color:#d46b08">npx ngrok http 3000</code></div>';
    }

    // 排程列表
    renderSchedules(data.schedules);

    // 訂閱者名單（重繪時保留已勾選狀態）
    const prevSelected = new Set(selectedSet);
    renderSubscribers(data.stats.subscribers);
    // 重新標記之前勾選的人
    data.stats.subscribers.forEach((s, i) => {
      if (prevSelected.has(s.userId)) {
        selectedSet.add(s.userId);
        const card = document.getElementById('sc-' + i);
        if (card) {
          card.classList.add('selected');
          document.getElementById('chk-' + i).textContent = '✓';
        }
      }
    });
    updateSelectedHint();

    document.getElementById('last-updated').textContent =
      '最後更新：' + new Date().toLocaleTimeString('zh-TW');

  } catch (e) {
    console.error(e);
  }
}

function renderSchedules(customs) {
  const builtins = [
    { id: 'daily-morning', cron: '0 9 * * *', message: '每天早安推播（含當日日期）', type: 'builtin' },
    { id: 'weekly-monday', cron: '30 8 * * 1', message: '每週一本週提醒', type: 'builtin' },
  ];
  const all = [...builtins, ...customs.map(s => ({ ...s, type: 'custom' }))];

  const tbody = document.getElementById('schedule-tbody');
  if (all.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#ccc;padding:20px">尚無排程</td></tr>';
    return;
  }

  tbody.innerHTML = all.map(s => \`
    <tr class="\${s.type === 'builtin' ? 'builtin' : ''}">
      <td><code>\${s.cron}</code></td>
      <td>\${cronDesc(s.cron)}</td>
      <td>\${s.message}</td>
      <td><span class="badge \${s.type === 'builtin' ? 'badge-gray' : 'badge-blue'}">\${s.type === 'builtin' ? '內建' : '自訂'}</span></td>
      <td>
        \${s.type === 'custom'
          ? '<button class="btn btn-red" style="padding:4px 10px;font-size:12px" onclick="deleteSchedule(\\'' + s.id + '\\')">刪除</button>'
          : ''}
      </td>
    </tr>
  \`).join('');
}

function cronDesc(cron) {
  const map = {
    '0 9 * * *': '每天 09:00',
    '30 8 * * 1': '每週一 08:30',
    '* * * * *': '每分鐘（測試）',
  };
  return map[cron] || cron;
}

let subscriberData = [];

function renderSubscribers(list) {
  subscriberData = list || [];
  const box = document.getElementById('subscriber-list-box');
  if (!subscriberData.length) {
    box.innerHTML = '<div style="color:#ccc;font-size:13px;padding:8px 0">目前沒有訂閱者，請在 LINE 傳「訂閱」加入</div>';
    return;
  }

  box.innerHTML = subscriberData.map((s, i) => {
    const avatarHtml = s.pictureUrl
      ? '<img class="subscriber-avatar" src="' + s.pictureUrl + '" data-ph="ph-' + i + '" onerror="imgFallback(this)">' +
        '<div class="subscriber-avatar-placeholder" id="ph-' + i + '" style="display:none">👤</div>'
      : '<div class="subscriber-avatar-placeholder">👤</div>';

    const date = s.subscribedAt
      ? new Date(s.subscribedAt).toLocaleDateString('zh-TW')
      : '不明';

    return '<div class="subscriber-card" id="sc-' + i + '" onclick="toggleSubscriber(' + i + ')">' +
      avatarHtml +
      '<div class="subscriber-info">' +
        '<div class="subscriber-name">' + escHtml(s.displayName) + '</div>' +
        '<div class="subscriber-id">' + s.userId + '</div>' +
        '<div class="subscriber-date">訂閱時間：' + date + '</div>' +
      '</div>' +
      '<div class="subscriber-check" id="chk-' + i + '"></div>' +
    '</div>';
  }).join('');

  updateSelectedHint();
}

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

const selectedSet = new Set();

function toggleSubscriber(i) {
  const card = document.getElementById('sc-' + i);
  const userId = subscriberData[i].userId;
  if (selectedSet.has(userId)) {
    selectedSet.delete(userId);
    card.classList.remove('selected');
    document.getElementById('chk-' + i).textContent = '';
  } else {
    selectedSet.add(userId);
    card.classList.add('selected');
    document.getElementById('chk-' + i).textContent = '✓';
  }
  updateSelectedHint();
}

function selectAll(val) {
  subscriberData.forEach((s, i) => {
    const card = document.getElementById('sc-' + i);
    if (!card) return;
    if (val) {
      selectedSet.add(s.userId);
      card.classList.add('selected');
      document.getElementById('chk-' + i).textContent = '✓';
    } else {
      selectedSet.delete(s.userId);
      card.classList.remove('selected');
      document.getElementById('chk-' + i).textContent = '';
    }
  });
  updateSelectedHint();
}

function updateSelectedHint() {
  const hint = document.getElementById('recipient-mode-hint');
  const countEl = document.getElementById('selected-count');
  if (selectedSet.size > 0) {
    hint.style.display = '';
    countEl.textContent = selectedSet.size;
  } else {
    hint.style.display = 'none';
  }
}

let currentTab = 'text';

function switchTab(tab) {
  currentTab = tab;
  ['text','image','link'].forEach(t => {
    document.getElementById('panel-' + t).style.display = t === tab ? '' : 'none';
    document.getElementById('tab-' + t).classList.toggle('active', t === tab);
  });
}

// 圖片預覽
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('img-file').addEventListener('change', function() {
    const file = this.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      document.getElementById('img-preview').src = e.target.result;
      document.getElementById('img-preview-box').style.display = '';
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('img-url').addEventListener('input', function() {
    const url = this.value.trim();
    if (url) {
      document.getElementById('img-preview').src = url;
      document.getElementById('img-preview-box').style.display = '';
    }
  });

  // 連結卡片封面圖上傳
  document.getElementById('link-img-file').addEventListener('change', async function() {
    const file = this.files[0];
    if (!file) return;

    const uploading = document.getElementById('link-img-uploading');
    uploading.style.display = '';

    try {
      const form = new FormData();
      form.append('image', file);
      const res = await fetch('/upload/image', { method: 'POST', body: form });
      const data = await res.json();

      if (data.error) {
        showToast('封面圖上傳失敗：' + data.error, 'error');
        return;
      }

      document.getElementById('link-img').value = data.imageUrl;
      document.getElementById('link-img-preview').src = data.imageUrl;
      document.getElementById('link-img-preview-box').style.display = '';
      showToast('✅ 封面圖上傳成功');
    } catch (e) {
      showToast('封面圖上傳失敗：' + e.message, 'error');
    } finally {
      uploading.style.display = 'none';
    }
  });

  // 封面圖網址輸入預覽
  document.getElementById('link-img').addEventListener('input', function() {
    const url = this.value.trim();
    if (url) {
      document.getElementById('link-img-preview').src = url;
      document.getElementById('link-img-preview-box').style.display = '';
    } else {
      document.getElementById('link-img-preview-box').style.display = 'none';
    }
  });
});

async function sendBroadcast() {
  if (!ngrokActive) {
    showToast('⚠️ ngrok 未啟動，訊息無法送達用戶', 'error');
    return;
  }

  const btn = document.getElementById('broadcast-btn');
  btn.disabled = true;
  btn.textContent = '發送中...';

  try {
    let res;

    const targetIds = selectedSet.size > 0 ? Array.from(selectedSet) : undefined;

    if (currentTab === 'text') {
      const msg = document.getElementById('broadcast-msg').value.trim();
      if (!msg) { showToast('請輸入訊息內容', 'error'); return; }
      res = await fetch('/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'text', message: msg, targetIds }),
      });

    } else if (currentTab === 'image') {
      const file = document.getElementById('img-file').files[0];
      const urlVal = document.getElementById('img-url').value.trim();

      if (file) {
        const form = new FormData();
        form.append('image', file);
        if (targetIds) form.append('targetIds', JSON.stringify(targetIds));
        res = await fetch('/broadcast/upload', { method: 'POST', body: form });
      } else if (urlVal) {
        if (!urlVal.startsWith('https://')) {
          showToast('圖片網址必須以 https:// 開頭', 'error'); return;
        }
        res = await fetch('/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'image', imageUrl: urlVal, targetIds }),
        });
      } else {
        showToast('請輸入圖片網址或上傳圖片', 'error'); return;
      }

    } else if (currentTab === 'link') {
      const title = document.getElementById('link-title').value.trim();
      const url = document.getElementById('link-url').value.trim();
      const description = document.getElementById('link-desc').value.trim();
      const imageUrl = document.getElementById('link-img').value.trim();
      if (!url) { showToast('請輸入連結網址', 'error'); return; }
      if (!url.startsWith('https://') && !url.startsWith('http://')) {
        showToast('連結網址格式不正確', 'error'); return;
      }
      res = await fetch('/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'link', title, description, url, imageUrl: imageUrl || undefined, targetIds }),
      });
    }

    const data = await res.json();
    if (!res.ok || data.error) {
      showToast('發送失敗：' + (data.error || res.statusText), 'error');
    } else if (data.sent === 0 && data.message) {
      showToast('⚠️ ' + data.message, 'error');
    } else {
      showToast('✅ 已發送給 ' + data.sent + ' 位訂閱者');
      document.getElementById('broadcast-msg').value = '';
      document.getElementById('img-url').value = '';
      document.getElementById('img-file').value = '';
      document.getElementById('img-preview-box').style.display = 'none';
      document.getElementById('link-title').value = '';
      document.getElementById('link-url').value = '';
      document.getElementById('link-desc').value = '';
      document.getElementById('link-img').value = '';
    }
  } catch (e) {
    showToast('發送失敗：' + e.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '▶ 立即發送';
  }
}

async function addSchedule() {
  const cron = document.getElementById('cron-expr').value.trim();
  const message = document.getElementById('cron-msg').value.trim();
  if (!cron || !message) {
    showToast('請填寫 CRON 表達式和訊息', 'error');
    return;
  }

  try {
    const res = await fetch('/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cron, message }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    showToast('✅ 排程新增成功');
    document.getElementById('cron-expr').value = '';
    document.getElementById('cron-msg').value = '';
    loadStatus();
  } catch (e) {
    showToast('新增失敗：' + e.message, 'error');
  }
}

async function deleteSchedule(id) {
  if (!confirm('確定要刪除此排程？')) return;
  try {
    const res = await fetch('/schedules/' + id, { method: 'DELETE' });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    showToast('✅ 排程已刪除');
    loadStatus();
  } catch (e) {
    showToast('刪除失敗：' + e.message, 'error');
  }
}

function copyUrl(url) {
  navigator.clipboard.writeText(url).then(() => showToast('✅ 已複製到剪貼簿'));
}

// 初始載入 + 自動刷新
loadStatus();
setInterval(loadStatus, 30000);
</script>
</body>
</html>`;
}

module.exports = { registerAdminRoutes, getNgrokInfo };
