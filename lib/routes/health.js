const { getDb } = require('../db');
const { sendJson, methodNotAllowed } = require('../http');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  let database = 'not-configured';
  let booksInDatabase = 0;

  if (process.env.MONGODB_URI) {
    try {
      const db = await getDb();
      await db.command({ ping: 1 });
      booksInDatabase = await db.collection('books').countDocuments();
      database = 'connected';
    } catch (error) {
      database = 'connection-failed';
    }
  }

  return sendJson(res, 200, {
    status: 'ok',
    database,
    booksInDatabase,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'add-your-server-side-gemini-api-key'),
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    aiProvider: 'Google Gemini'
  });
};
