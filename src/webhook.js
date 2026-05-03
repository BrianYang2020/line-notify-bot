const { handleMessage } = require('./handlers/message');
const { handlePostback } = require('./handlers/postback');

module.exports = function webhookRouter(client) {
  return async (req, res) => {
    const events = req.body.events;

    await Promise.all(
      events.map(event => {
        if (event.type === 'message' && event.message.type === 'text') {
          return handleMessage(client, event);
        }
        if (event.type === 'postback') {
          return handlePostback(client, event);
        }
        return Promise.resolve();
      })
    );

    res.status(200).end();
  };
};
