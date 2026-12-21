const { getDb } = require('../db');
const { sendJson, readBody, queryParam, methodNotAllowed, safeError } = require('../http');
const catalogue = require('../../data/books.json');

function normalizeBookId(value) {
  const text = String(value || '').trim();
  if (/^[0-9]+$/.test(text)) return Number(text);
  if (/^ol_OL[0-9]+W$/.test(text)) return text;
  return null;
}

function cleanExternalBook(book, bookId) {
  if (!book || String(book.id) !== String(bookId) || book.source !== 'open-library') return null;
  const title = String(book.title || '').trim().slice(0, 250);
  const author = String(book.author || 'Author not listed').trim().slice(0, 250);
  const cover = String(book.cover || '').slice(0, 700);
  const openLibraryKey = String(bookId).replace(/^ol_/, '');
  if (!title || !/^https:\/\/covers\.openlibrary\.org\//.test(cover) && cover) return null;
  if (book.openLibraryKey && String(book.openLibraryKey) !== openLibraryKey) return null;

  return {
    id: bookId,
    title,
    author,
    category: String(book.category || 'Open Library').slice(0, 100),
    pages: Math.max(0, Number(book.pages || 0)),
    isbn: String(book.isbn || '').slice(0, 32),
    shortSummary: String(book.shortSummary || '').slice(0, 500),
    summary: String(book.summary || '').slice(0, 1200),
    cover,
    source: 'open-library',
    openLibraryKey,
    openLibraryUrl: 'https://openlibrary.org/works/' + openLibraryKey,
    firstPublishYear: Number(book.firstPublishYear || 0),
    editionCount: Number(book.editionCount || 0),
    hasFullText: Boolean(book.hasFullText),
    publicScan: Boolean(book.publicScan),
    archiveId: String(book.archiveId || '').slice(0, 120)
  };
}

function getVisitorId(req) {
  const visitorId = String((req.headers && req.headers['x-library-visitor']) || '').trim();
  if (!/^[a-zA-Z0-9_-]{16,90}$/.test(visitorId)) return null;
  return visitorId;
}

async function readShelf(db, visitorId) {
  const saved = await db.collection('reading_shelf')
    .find({ visitorId })
    .sort({ updatedAt: -1 })
    .toArray();

  return saved.map((item) => ({
    book: item.book,
    progress: item.progress || 0,
    status: item.status || 'want-to-read',
    addedAt: item.createdAt,
    updatedAt: item.updatedAt
  })).filter((item) => item.book);
}

module.exports = async function handler(req, res) {
  try {
    const visitorId = getVisitorId(req);
    if (!visitorId) {
      return sendJson(res, 400, { error: 'A browser visitor ID is required. Refresh the page and try again.' });
    }

    const db = await getDb();
    const shelf = db.collection('reading_shelf');
    await shelf.createIndex(
      { visitorId: 1, bookId: 1 },
      { unique: true, partialFilterExpression: { visitorId: { $type: 'string' } } }
    );

    if (req.method === 'GET') {
      const items = await readShelf(db, visitorId);
      return sendJson(res, 200, { items, count: items.length });
    }

    if (req.method === 'POST') {
      const body = readBody(req);
      const bookId = normalizeBookId(body.bookId);
      if (bookId === null) return sendJson(res, 400, { error: 'A valid book ID is required.' });

      let book = typeof bookId === 'number'
        ? await db.collection('books').findOne({ id: bookId }, { projection: { _id: 0 } })
        : cleanExternalBook(body.book, bookId);
      if (!book && typeof bookId === 'number') book = catalogue.find((item) => Number(item.id) === bookId);
      if (!book) return sendJson(res, 404, { error: 'This book could not be verified. Search for it again and retry.' });

      const now = new Date();
      await shelf.updateOne(
        { visitorId, bookId },
        {
          $setOnInsert: {
            visitorId,
            bookId,
            book,
            progress: 0,
            status: 'want-to-read',
            createdAt: now
          },
          $set: { updatedAt: now }
        },
        { upsert: true }
      );

      const items = await readShelf(db, visitorId);
      return sendJson(res, 200, { message: 'Book saved to My Shelf.', items, count: items.length });
    }

    if (req.method === 'PATCH') {
      const body = readBody(req);
      const bookId = normalizeBookId(body.bookId);
      const progress = Number(body.progress);
      if (bookId === null || !Number.isInteger(progress) || progress < 0 || progress > 100) {
        return sendJson(res, 400, { error: 'Enter a book ID and reading progress from 0 to 100.' });
      }

      const status = progress === 100 ? 'completed' : progress > 0 ? 'reading' : 'want-to-read';
      const result = await shelf.updateOne(
        { visitorId, bookId },
        { $set: { progress, status, updatedAt: new Date() } }
      );
      if (!result.matchedCount) return sendJson(res, 404, { error: 'That book is not on your shelf yet.' });

      const items = await readShelf(db, visitorId);
      return sendJson(res, 200, { message: 'Reading progress updated.', items, count: items.length });
    }

    if (req.method === 'DELETE') {
      const body = readBody(req);
      const bookId = normalizeBookId(body.bookId || queryParam(req, 'bookId'));
      if (bookId === null) return sendJson(res, 400, { error: 'A valid book ID is required.' });
      await shelf.deleteOne({ visitorId, bookId });
      const items = await readShelf(db, visitorId);
      return sendJson(res, 200, { message: 'Book removed from My Shelf.', items, count: items.length });
    }

    return methodNotAllowed(res, ['GET', 'POST', 'PATCH', 'DELETE']);
  } catch (error) {
    return safeError(res, error);
  }
};
