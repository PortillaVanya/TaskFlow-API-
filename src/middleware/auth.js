const crypto = require('crypto');

/**
 * Middleware de autenticacion por API Key (Seguridad por diseno / OWASP A01).
 * Lee el secreto desde variables de entorno, nunca hardcodeado en codigo fuente.
 */
function requireApiKey(req, res, next) {
  const configuredKey = process.env.API_KEY;
  if (!configuredKey) {
    return res.status(500).json({
      error: 'Configuracion de seguridad incompleta en el servidor.'
    });
  }

  const providedKey = req.header('x-api-key');
  if (!providedKey) {
    return res.status(401).json({
      error: 'No autorizado. Debes enviar el header x-api-key.'
    });
  }

  const a = Buffer.from(providedKey);
  const b = Buffer.from(configuredKey);

  // Comparacion en tiempo constante para evitar ataques de temporizacion
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({
      error: 'API Key invalida.'
    });
  }

  return next();
}

module.exports = { requireApiKey };
