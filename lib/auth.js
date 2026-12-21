const crypto = require('crypto');
const { promisify } = require('util');
const { ObjectId } = require('mongodb');
const { getDb } = require('./db');

const scrypt = promisify(crypto.scrypt);
const COOKIE_NAME = 'smartai_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    const error = new Error('SESSION_SECRET must contain at least 32 characters.');
    error.code = 'SESSION_NOT_CONFIGURED';
    throw error;
  }
  return secret;
}

async function hashPassword(password, salt) {
  const passwordSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = await scrypt(password, passwordSalt, 64);
  return { salt: passwordSalt, hash: Buffer.from(derived).toString('hex') };
}

async function verifyPassword(password, salt, savedHash) {
  const derived = await scrypt(password, salt, 64);
  const actual = Buffer.from(derived);
  const expected = Buffer.from(savedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function signSession(user) {
  const payload = Buffer.from(JSON.stringify({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return payload + '.' + signature;
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  const cookies = header.split(';');
  for (const cookie of cookies) {
    const parts = cookie.trim().split('=');
    if (parts.shift() === name) return decodeURIComponent(parts.join('='));
  }
  return null;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac('sha256', getSecret()).update(parts[0]).digest();
  let provided;
  try { provided = Buffer.from(parts[1], 'base64url'); } catch (_) { return null; }
  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) return null;

  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie', COOKIE_NAME + '=' + encodeURIComponent(token) + '; HttpOnly; Path=/; SameSite=Lax; Max-Age=' + SESSION_SECONDS + secure);
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie', COOKIE_NAME + '=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' + secure);
}

async function getUserFromRequest(req) {
  const session = verifySession(readCookie(req, COOKIE_NAME));
  if (!session || !ObjectId.isValid(session.sub)) return null;
  const db = await getDb();
  const user = await db.collection('users').findOne(
    { _id: new ObjectId(session.sub) },
    { projection: { passwordHash: 0, passwordSalt: 0 } }
  );
  return user || null;
}

module.exports = {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  signSession,
  setSessionCookie,
  clearSessionCookie,
  getUserFromRequest
};
