require('dotenv').config();
const { createApp } = require('./app');

const port = Number.parseInt(process.env.PORT || '3000', 10);
const app = createApp();

app.listen(port, () => {
  const slot = process.env.DEPLOY_SLOT || 'blue';
  const version = process.env.APP_VERSION || '1.0.0';
  console.log(`TaskFlow escuchando en http://localhost:${port} [slot=${slot}, v=${version}]`);
  console.log(`Swagger UI disponible en http://localhost:${port}/api-docs`);
});
