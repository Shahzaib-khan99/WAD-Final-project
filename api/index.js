const { sendJson, safeError } = require('../lib/http');


const routes = {
  books: require('../lib/routes/books'),
  'catalogue-search': require('../lib/routes/catalogue-search'),
  auth: require('../lib/routes/auth'),
  shelf: require('../lib/routes/shelf'),
  ai: require('../lib/routes/ai'),
  forms: require('../lib/routes/forms'),
  health: require('../lib/routes/health')
};

module.exports = async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');
    const route = (url.searchParams.get('route') || url.pathname.replace(/^\/api\/?/, '').split('/')[0]).toLowerCase();
    const routeHandler = routes[route];
    if (!routeHandler) return sendJson(res, 404, { error: 'API route not found.' });
    return await routeHandler(req, res);
  } catch (error) {
    return safeError(res, error);
  }
};
