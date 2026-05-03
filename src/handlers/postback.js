const { addSubscriber, removeSubscriber } = require('../store');

async function handlePostback(client, event) {
  const userId = event.source.userId;
  const data = event.postback.data;
  const replyToken = event.replyToken;

  if (data === 'action=subscribe') {
    const added = addSubscriber(userId);
    return client.replyMessage(replyToken, {
      type: 'text',
      text: added ? '訂閱成功 ✅' : '您已是訂閱者',
    });
  }

  if (data === 'action=unsubscribe') {
    const removed = removeSubscriber(userId);
    return client.replyMessage(replyToken, {
      type: 'text',
      text: removed ? '已取消訂閱 🔕' : '您尚未訂閱',
    });
  }

  return Promise.resolve();
}

module.exports = { handlePostback };
