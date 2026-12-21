function sendJson(res, status, payload) {
  res.status(status).json(payload);
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return {};
}

function queryParam(req, name) {
  try {
    const url = new URL(req.url, 'http://localhost');
    return url.searchParams.get(name);
  } catch (_) {
    return null;
  }
}

function methodNotAllowed(res, methods) {
  res.setHeader('Allow', methods.join(', '));
  return sendJson(res, 405, { error: 'Method not allowed.' });
}

function safeError(res, error) {
  if (error && error.code === 'MONGODB_NOT_CONFIGURED') {
    return sendJson(res, 503, { error: 'Database is not configured yet. Add MONGODB_URI using the setup guide.' });
  }
  console.error('[SmartAI Library API]', error);
  return sendJson(res, 500, { error: 'The request could not be completed. Check the server configuration and try again.' });
}

module.exports = { sendJson, readBody, queryParam, methodNotAllowed, safeError };
