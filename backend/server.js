const { createApp } = require('./app');

const app = createApp({
  n8nWebhookUrl: process.env.N8N_WEBHOOK_URL,
  n8nWebhookToken: process.env.N8N_WEBHOOK_TOKEN,
  frontendOrigin: process.env.FRONTEND_ORIGIN,
});
const port = Number(process.env.PORT || 3000);

app.listen(port, '0.0.0.0', () => {
  console.log(`Feedback API listening on port ${port}`);
});
