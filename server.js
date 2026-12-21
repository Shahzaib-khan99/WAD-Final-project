const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function loadLocalEnvironment() {
  const envFile = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envFile)) return;
  fs.readFileSync(envFile, 'utf8').split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const divider = trimmed.indexOf('=');
    if (divider < 1) return;
    const key = trimmed.slice(0, divider).trim();
    let value = trimmed.slice(divider + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 100 * 1024) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (_) { reject(new Error('Request body must be valid JSON.')); }
    });
    req.on('error', reject);
  });
}

function responseAdapter(res) {
  return {
    statusCode: 200,
    setHeader(name, value) { res.setHeader(name, value); },
    status(code) { this.statusCode = code; return this; },
    json(payload) {
      if (res.writableEnded) return;
      const body = JSON.stringify(payload);
      res.statusCode = this.statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Length', Buffer.byteLength(body));
      res.end(body);
    }
  };
}

async function handleApi(req, res, pathname) {
  const route = pathname.replace(/^\/api\//, '').replace(/\/$/, '');
  const knownRoutes = ['books', 'catalogue-search', 'auth', 'shelf', 'ai', 'forms', 'health'];
  if (!knownRoutes.includes(route)) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'API route not found.' }));
    return;
  }

  try {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) req.body = await parseBody(req);
    const handler = require(path.join(ROOT, 'lib', 'routes', route + '.js'));
    await handler(req, responseAdapter(res));
    if (!res.writableEnded) {
      res.writeHead(204);
      res.end();
    }
  } catch (error) {
    console.error('[SmartAI local server]', error);
    if (!res.headersSent) {
      res.writeHead(error.message === 'Request body is too large.' ? 413 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    if (!res.writableEnded) res.end(JSON.stringify({ error: error.message || 'Request failed.' }));
  }
}

function serveStatic(req, res, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); }
  catch (_) {
    res.writeHead(400); res.end('Bad request'); return;
  }
  if (decoded === '/') decoded = '/index.html';
  let filePath = path.resolve(ROOT, '.' + decoded);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext.match(/\.(jpg|jpeg|png|webp|svg)$/) ? 'public, max-age=86400' : 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
}

loadLocalEnvironment();

function createLocalServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return handleApi(req, res, url.pathname);
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }); res.end('Method not allowed'); return;
    }
    return serveStatic(req, res, url.pathname);
  });
}

const preferredPort = Number(process.env.PORT || 3000);

function startServer(port) {
  const server = createLocalServer();

  server.once('error', function (error) {
    if (error.code === 'EADDRINUSE' && !process.env.PORT && port < preferredPort + 10) {
      console.log('Port ' + port + ' is already in use. Trying port ' + (port + 1) + ' instead.');
      startServer(port + 1);
      return;
    }

    console.error('Could not start SmartAI Library:', error.message);
    if (error.code === 'EADDRINUSE') {
      console.error('Close the other program using port ' + port + ', or start with a different PORT value.');
    }
    process.exit(1);
  });

  server.listen(port, '0.0.0.0', function () {
    console.log('SmartAI Library is running at http://localhost:' + port);
    console.log('Press Ctrl+C to stop the local server.');
  });
}

startServer(preferredPort);
