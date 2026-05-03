const { addSubscriber, removeSubscriber } = require('../store');

function buildHelpMenu() {
  return {
    type: 'flex',
    altText: '功能選單',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: '📋 功能選單',
            weight: 'bold',
            size: 'xl',
            color: '#ffffff',
          },
        ],
        backgroundColor: '#27ACB2',
        paddingAll: '20px',
      },
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: '請選擇您需要的功能',
            size: 'sm',
            color: '#888888',
            margin: 'md',
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: '#27ACB2',
            action: {
              type: 'message',
              label: '🔍 查詢',
              text: '查詢',
            },
          },
          {
            type: 'button',
            style: 'primary',
            color: '#00C851',
            action: {
              type: 'message',
              label: '🔔 訂閱',
              text: '訂閱',
            },
          },
          {
            type: 'button',
            style: 'secondary',
            action: {
              type: 'message',
              label: '🔕 取消訂閱',
              text: '取消訂閱',
            },
          },
        ],
        flex: 0,
      },
    },
  };
}

function buildSubscribeCard(displayName, subscribed) {
  const isNew = subscribed;
  return {
    type: 'flex',
    altText: isNew ? '訂閱成功' : '您已是訂閱者',
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: isNew ? '訂閱成功 ✅' : '您已是訂閱者 ✅',
            weight: 'bold',
            size: 'xl',
            color: '#00C851',
            align: 'center',
          },
          {
            type: 'text',
            text: `${displayName}，您將收到每日推播通知`,
            size: 'sm',
            color: '#888888',
            align: 'center',
            margin: 'md',
          },
          {
            type: 'text',
            text: new Date().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' }),
            size: 'xs',
            color: '#aaaaaa',
            align: 'center',
            margin: 'sm',
          },
        ],
        paddingAll: '20px',
        backgroundColor: '#F0FFF4',
      },
    },
  };
}

function buildUnsubscribeCard(removed) {
  return {
    type: 'flex',
    altText: removed ? '取消訂閱成功' : '您尚未訂閱',
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: removed ? '已取消訂閱 🔕' : '您尚未訂閱',
            weight: 'bold',
            size: 'xl',
            color: removed ? '#FF4444' : '#888888',
            align: 'center',
          },
          {
            type: 'text',
            text: removed ? '您不會再收到推播通知' : '輸入「訂閱」即可開始接收通知',
            size: 'sm',
            color: '#888888',
            align: 'center',
            margin: 'md',
          },
        ],
        paddingAll: '20px',
      },
    },
  };
}

function buildBroadcastCard(message) {
  return {
    type: 'flex',
    altText: message,
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: '📢 排程通知',
            weight: 'bold',
            color: '#ffffff',
            size: 'sm',
          },
        ],
        backgroundColor: '#FF6B35',
        paddingAll: '15px',
      },
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          {
            type: 'text',
            text: message,
            wrap: true,
            size: 'md',
            color: '#333333',
          },
          {
            type: 'text',
            text: new Date().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' }),
            size: 'xs',
            color: '#aaaaaa',
            margin: 'lg',
          },
        ],
        paddingAll: '20px',
      },
    },
  };
}

async function handleMessage(client, event) {
  const userId = event.source.userId;
  const text = event.message.text.trim();
  const replyToken = event.replyToken;

  if (text === '幫助' || text === 'help') {
    return client.replyMessage(replyToken, buildHelpMenu());
  }

  if (text === '訂閱') {
    let profile = { userId, displayName: '未知用戶', pictureUrl: null };
    try {
      profile = await client.getProfile(userId);
    } catch {}
    const added = addSubscriber(profile);
    return client.replyMessage(replyToken, buildSubscribeCard(profile.displayName, added));
  }

  if (text === '取消訂閱') {
    const removed = removeSubscriber(userId);
    return client.replyMessage(replyToken, buildUnsubscribeCard(removed));
  }

  if (text === '查詢') {
    const { getSubscribers } = require('../store');
    const count = getSubscribers().length;
    return client.replyMessage(replyToken, {
      type: 'text',
      text: `📊 目前共有 ${count} 位訂閱者`,
    });
  }

  return client.replyMessage(replyToken, {
    type: 'text',
    text: `你說的是：${text}\n\n輸入「幫助」查看功能`,
  });
}

function buildImageMessage(imageUrl, previewUrl) {
  return {
    type: 'image',
    originalContentUrl: imageUrl,
    previewImageUrl: previewUrl || imageUrl,
  };
}

function buildLinkCard({ title, description, url, imageUrl }) {
  const bodyContents = [
    {
      type: 'text',
      text: title || '查看連結',
      weight: 'bold',
      size: 'lg',
      wrap: true,
      color: '#333333',
    },
  ];

  if (description) {
    bodyContents.push({
      type: 'text',
      text: description,
      size: 'sm',
      color: '#888888',
      wrap: true,
      margin: 'md',
    });
  }

  const bubble = {
    type: 'bubble',
    body: {
      type: 'box',
      layout: 'vertical',
      contents: bodyContents,
      paddingAll: '20px',
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      contents: [
        {
          type: 'button',
          style: 'primary',
          color: '#06C755',
          action: {
            type: 'uri',
            label: '開啟連結',
            uri: url,
          },
        },
      ],
      paddingAll: '12px',
    },
  };

  if (imageUrl) {
    bubble.hero = {
      type: 'image',
      url: imageUrl,
      size: 'full',
      aspectRatio: '20:13',
      aspectMode: 'cover',
    };
  }

  return {
    type: 'flex',
    altText: title || url,
    contents: bubble,
  };
}

module.exports = { handleMessage, buildBroadcastCard, buildImageMessage, buildLinkCard };
