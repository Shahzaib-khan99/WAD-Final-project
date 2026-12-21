const { getDb } = require('../db');
const { sendJson, readBody, methodNotAllowed, safeError } = require('../http');
const {
  hashPassword,
  verifyPassword,
  signSession,
  setSessionCookie,
  clearSessionCookie,
  getUserFromRequest
} = require('../auth');

function publicUser(user) {
  return { id: user._id.toString(), name: user.name, email: user.email };
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const user = await getUserFromRequest(req);
      return sendJson(res, 200, { authenticated: Boolean(user), user: user ? publicUser(user) : null });
    }

    if (req.method !== 'POST') return methodNotAllowed(res, ['GET', 'POST']);
    const body = readBody(req);
    const action = String(body.action || '').toLowerCase();

    if (action === 'logout') {
      clearSessionCookie(res);
      return sendJson(res, 200, { message: 'You have been logged out.' });
    }

    const db = await getDb();
    const users = db.collection('users');
    await users.createIndex({ email: 1 }, { unique: true });

    if (action === 'register') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (name.length < 2 || name.length > 60) return sendJson(res, 400, { error: 'Enter a name between 2 and 60 characters.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: 'Enter a valid email address.' });
      if (password.length < 8 || password.length > 128) return sendJson(res, 400, { error: 'Your password must contain 8 to 128 characters.' });

      const existing = await users.findOne({ email });
      if (existing) return sendJson(res, 409, { error: 'An account with this email already exists. Please log in.' });

      const credentials = await hashPassword(password);
      const user = {
        name,
        email,
        passwordSalt: credentials.salt,
        passwordHash: credentials.hash,
        createdAt: new Date()
      };
      const result = await users.insertOne(user);
      user._id = result.insertedId;
      setSessionCookie(res, signSession(user));
      return sendJson(res, 201, { message: 'Your SmartAI Library account is ready.', user: publicUser(user) });
    }

    if (action === 'login') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = await users.findOne({ email });
      if (!user || !(await verifyPassword(password, user.passwordSalt, user.passwordHash))) {
        return sendJson(res, 401, { error: 'Email or password is incorrect.' });
      }
      setSessionCookie(res, signSession(user));
      return sendJson(res, 200, { message: 'Welcome back to SmartAI Library.', user: publicUser(user) });
    }

    return sendJson(res, 400, { error: 'Choose a valid account action.' });
  } catch (error) {
    if (error && error.code === 'SESSION_NOT_CONFIGURED') {
      return sendJson(res, 503, { error: 'Set SESSION_SECRET to a random value of at least 32 characters.' });
    }
    if (error && error.code === 11000) return sendJson(res, 409, { error: 'An account with this email already exists.' });
    return safeError(res, error);
  }
};
