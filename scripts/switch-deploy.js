const { execSync } = require('node:child_process');

const target = process.argv[2];
if (target !== 'blue' && target !== 'green') {
  console.error('Uso: node scripts/switch-deploy.js <blue|green>');
  process.exit(1);
}

console.log(`Cambiando trafico de produccion (puerto 8081) hacia el entorno: ${target} ...`);
execSync(
  `docker exec taskflow-proxy sh -c "cp /etc/nginx/slots/nginx-${target}.conf /etc/nginx/conf.d/default.conf && nginx -s reload"`,
  { stdio: 'inherit' }
);

fetch('http://localhost:8081/version')
  .then((res) => res.json())
  .then((data) => {
    console.log('Cambio completado con cero tiempo de inactividad (Zero Downtime):', JSON.stringify(data));
  })
  .catch((err) => {
    console.error('No se pudo consultar http://localhost:8081/version:', err.message);
    process.exit(1);
  });
