# LINE Notify Bot 專案文件

## 專案概覽

本地運行的 LINE Bot，具備訂閱管理、排程推播、多媒體廣播，以及瀏覽器管理後台。

---

## 專案結構

```
line-bot/
├── src/
│   ├── index.js          # 主程式入口、API 路由
│   ├── webhook.js        # LINE 事件分發
│   ├── scheduler.js      # 排程推播管理
│   ├── store.js          # 訂閱者與排程的 JSON 讀寫
│   ├── admin.js          # 管理後台 HTML + API
│   └── handlers/
│       ├── message.js    # 訊息處理、Flex Message 建構
│       └── postback.js   # 按鈕 postback 處理
├── uploads/              # 上傳圖片存放目錄
├── subscribers.json      # 訂閱者資料（自動建立）
├── schedules.json        # 自訂排程資料（自動建立）
├── .env                  # 環境變數（勿上傳 Git）
├── .env.example          # 環境變數範本
└── package.json
```

---

## 環境需求

- Node.js 18+
- ngrok 帳號（免費）

---

## 安裝與啟動

### 1. 安裝依賴

```bash
npm install
```

### 2. 設定環境變數

```bash
cp .env.example .env
```

編輯 `.env`，填入 LINE Developers Console 的金鑰：

```
CHANNEL_ACCESS_TOKEN=你的 Channel Access Token
CHANNEL_SECRET=你的 Channel Secret
PORT=3000
```

**取得金鑰位置：**
- `CHANNEL_ACCESS_TOKEN`：LINE Developers → Messaging API → Channel access token → Issue
- `CHANNEL_SECRET`：LINE Developers → Basic settings → Channel secret

### 3. 啟動 ngrok

```bash
# 首次需設定 authtoken（從 dashboard.ngrok.com 取得）
npx ngrok config add-authtoken 你的token

# 啟動（此視窗需保持開啟）
npx ngrok http 3000
```

將輸出的 `https://xxxx.ngrok-free.app` 填入 LINE Developers Console：
- Webhook URL：`https://xxxx.ngrok-free.app/webhook`
- 點擊 **Verify** 確認連線

### 4. 啟動 Bot

```bash
npm start
```

管理後台：[http://localhost:3000/admin](http://localhost:3000/admin)

---

## LINE Bot 指令

| 用戶傳送 | Bot 回應 |
|---------|---------|
| `幫助` | Flex Message 功能選單（3 個按鈕） |
| `訂閱` | 自動取得 LINE 顯示名稱與頭像，寫入 subscribers.json，回覆綠色確認卡片 |
| `取消訂閱` | 從 subscribers.json 移除，回覆確認訊息 |
| `查詢` | 回覆目前訂閱人數 |
| 其他文字 | 回覆「你說的是：{內容}，輸入『幫助』查看功能」 |

---

## 管理後台功能

網址：`http://localhost:3000/admin`

### 狀態總覽
- 訂閱者人數
- Bot 運行狀態（綠點動畫）
- ngrok 連線狀態（即時偵測 port 4040）
- ngrok Webhook 網址（含一鍵複製）
- 若 ngrok 未啟動：顯示橘色警告 + 啟動指令
- 每 30 秒自動刷新

### 發送廣播訊息

支援三種模式（點分頁切換）：

**💬 文字**
- 帶橘色標頭的廣播卡片，含時間戳記

**🖼️ 圖片**
- 輸入 HTTPS 圖片網址，或從電腦上傳（自動透過 ngrok 轉為公開網址）
- 即時預覽
- 發送前自動檢查 ngrok 是否在線

**🔗 連結卡片**
- 標題、連結網址、描述文字、封面圖（均可選填）
- 封面圖支援 HTTPS 網址輸入或從電腦上傳
- 底部顯示「開啟連結」綠色按鈕

### 指定收件人
- 訂閱者名單顯示頭像、LINE 顯示名稱、userId、訂閱日期
- 點擊卡片勾選（綠色邊框）
- 全選 / 取消全選 快速操作
- **未勾選任何人 = 發給全部訂閱者**
- 已勾選時頂部顯示「已選取 N 人」提示

### 排程管理
- 查看內建排程與自訂排程
- 新增自訂排程（CRON 表達式 + 訊息內容）
- 刪除自訂排程
- 時區：Asia/Taipei

---

## 內建排程

| 排程 ID | CRON | 觸發時間 | 內容 |
|--------|------|---------|------|
| `daily-morning` | `0 9 * * *` | 每天 09:00 | 早安推播 + 當日日期 |
| `weekly-monday` | `30 8 * * 1` | 每週一 08:30 | 本週提醒 |

---

## API 端點

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/webhook` | LINE webhook 接收端 |
| `GET` | `/admin` | 管理後台 HTML |
| `GET` | `/api/status` | Bot、ngrok、訂閱者狀態 |
| `POST` | `/broadcast` | 廣播文字／圖片／連結卡片，支援 `targetIds` |
| `POST` | `/broadcast/upload` | 上傳圖片並廣播 |
| `POST` | `/upload/image` | 上傳圖片取得公開網址（封面圖用） |
| `GET` | `/schedules` | 查詢所有排程 |
| `POST` | `/schedules` | 新增自訂排程 |
| `DELETE` | `/schedules/:id` | 刪除自訂排程 |

### POST /broadcast 格式

```json
// 文字
{ "type": "text", "message": "訊息內容", "targetIds": ["Uxxxx"] }

// 圖片（網址）
{ "type": "image", "imageUrl": "https://...", "targetIds": ["Uxxxx"] }

// 連結卡片
{
  "type": "link",
  "title": "標題",
  "description": "描述",
  "url": "https://...",
  "imageUrl": "https://...",
  "targetIds": ["Uxxxx"]
}
```

`targetIds` 省略時發給全部訂閱者。

---

## subscribers.json 格式

```json
[
  {
    "userId": "U***************************",
    "displayName": "****",
    "pictureUrl": "https://sprofile.line-scdn.net/...",
    "subscribedAt": "****-**-**T**:**:**.**Z"
  }
]
```

舊格式（純字串陣列）會在讀取時自動升級，顯示名稱標示為「未知用戶」，重新訂閱一次即可更新。

---

## schedules.json 格式

```json
[
  {
    "id": "custom-1714704000000",
    "cron": "0 12 * * 5",
    "message": "週五午安！"
  }
]
```

可直接編輯此檔案新增排程，重啟 Bot 後生效。

---

## 圖片規格

| 用途 | 建議尺寸 | 比例 | 格式 | 大小上限 |
|------|---------|------|------|---------|
| 圖片訊息 | 1024px 以上 | 任意 | JPG / PNG | 10MB |
| 連結卡片封面圖 | 1024 × 673px | 20:13 | JPG / PNG | 10MB |

圖片網址必須為 HTTPS（上傳功能透過 ngrok 自動處理）。

---

## 測試指令

```bash
# 手動廣播文字
curl -X POST http://localhost:3000/broadcast \
  -H "Content-Type: application/json" \
  -d '{"type":"text","message":"測試通知"}'

# 指定對象發送
curl -X POST http://localhost:3000/broadcast \
  -H "Content-Type: application/json" \
  -d '{"type":"text","message":"Hi","targetIds":["U***************************"]}'

# 查看排程
curl http://localhost:3000/schedules

# 新增每分鐘排程（測試用）
curl -X POST http://localhost:3000/schedules \
  -H "Content-Type: application/json" \
  -d '{"cron":"* * * * *","message":"測試排程"}'
```

---

## 常見問題

**Q: ngrok 視窗關掉就無法接收訊息？**
A: 是的，ngrok 需保持運行。管理後台會即時顯示 ngrok 狀態，關掉時出現橘色警告。

**Q: 訂閱者顯示「未知用戶」？**
A: 這是從舊格式升級的訂閱者。請用戶重新在 LINE 傳「訂閱」即可更新姓名與頭像。

**Q: 上傳圖片後 LINE 收不到？**
A: 確認 ngrok 正在運行，且 LINE Developers Console 的 Webhook URL 已更新為最新的 ngrok 網址。

**Q: 排程沒有觸發？**
A: 確認時區為 Asia/Taipei，可暫時改 CRON 為 `* * * * *`（每分鐘）測試。

---

## 相依套件

| 套件 | 用途 |
|------|------|
| `@line/bot-sdk` | LINE Messaging API SDK |
| `express` | HTTP 伺服器 |
| `node-cron` | 排程管理 |
| `multer` | 圖片上傳處理 |
| `dotenv` | 環境變數讀取 |
