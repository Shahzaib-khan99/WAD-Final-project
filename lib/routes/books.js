const { getDb } = require('../db');
const { sendJson, methodNotAllowed, safeError } = require('../http');
const catalog = require('../../data/books.json');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  try {
    const db = await getDb();
    const collection = db.collection('books');
    await collection.createIndex({ id: 1 }, { unique: true });


    await collection.bulkWrite(catalog.map((book) => ({
      updateOne: {
        filter: { id: book.id },
        update: { $set: book },
        upsert: true
      }
    })), { ordered: false });

    const books = await collection.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray();
    return sendJson(res, 200, { books, source: 'mongodb-atlas' });
  } catch (error) {
    return safeError(res, error);
  }
};
