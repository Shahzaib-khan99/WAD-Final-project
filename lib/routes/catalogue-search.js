const { sendJson, queryParam, methodNotAllowed } = require('../http');

const cache = new Map();
const CACHE_TIME = 10 * 60 * 1000;
const SEARCH_FIELDS = [
  'key', 'title', 'author_name', 'cover_i', 'first_publish_year',
  'edition_count', 'number_of_pages_median', 'isbn', 'subject',
  'has_fulltext', 'public_scan_b', 'ia'
].join(',');

function makeBook(record) {
  const workKey = String(record.key || '').split('/').pop();
  if (!workKey || !/^OL[0-9]+W$/.test(workKey)) return null;

  const subjects = Array.isArray(record.subject) ? record.subject.slice(0, 3) : [];
  const author = Array.isArray(record.author_name) && record.author_name.length
    ? record.author_name.join(', ')
    : 'Author not listed';
  const cover = record.cover_i
    ? 'https://covers.openlibrary.org/b/id/' + Number(record.cover_i) + '-L.jpg?default=false'
    : '';

  return {
    id: 'ol_' + workKey,
    title: String(record.title || 'Untitled book'),
    author,
    category: subjects[0] || 'Open Library',
    pages: Number(record.number_of_pages_median || 0),
    isbn: Array.isArray(record.isbn) && record.isbn.length ? String(record.isbn[0]) : '',
    shortSummary: subjects.length ? subjects.join(' · ') : 'Book record from Open Library.',
    summary: subjects.length ? 'Subjects: ' + subjects.join(', ') : 'Explore this book record on Open Library.',
    cover,
    source: 'open-library',
    openLibraryKey: workKey,
    openLibraryUrl: 'https://openlibrary.org/works/' + workKey,
    firstPublishYear: Number(record.first_publish_year || 0),
    editionCount: Number(record.edition_count || 0),
    hasFullText: Boolean(record.has_fulltext),
    publicScan: Boolean(record.public_scan_b),
    archiveId: Array.isArray(record.ia) && record.ia.length ? String(record.ia[0]) : ''
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  const query = String(queryParam(req, 'q') || '').trim().slice(0, 120);
  const field = String(queryParam(req, 'field') || 'all').toLowerCase();
  if (query.length < 2) return sendJson(res, 200, { books: [], source: 'open-library' });
  if (!['all', 'title', 'author'].includes(field)) {
    return sendJson(res, 400, { error: 'Choose all fields, title or author.' });
  }

  const cacheKey = field + ':' + query.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_TIME) {
    return sendJson(res, 200, { books: cached.books, source: 'open-library-cache' });
  }

  try {
    const parameters = new URLSearchParams({ fields: SEARCH_FIELDS, limit: '24' });
    if (field === 'title') parameters.set('title', query);
    else if (field === 'author') parameters.set('author', query);
    else parameters.set('q', query);

    const response = await fetch('https://openlibrary.org/search.json?' + parameters.toString(), {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SmartAI-Library/4.1' + (process.env.OPEN_LIBRARY_CONTACT_EMAIL ? ' (' + process.env.OPEN_LIBRARY_CONTACT_EMAIL + ')' : '')
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error('Open Library search is temporarily unavailable.');

    const data = await response.json();
    const books = (data.docs || []).map(makeBook).filter(Boolean);
    cache.set(cacheKey, { time: Date.now(), books });
    if (cache.size > 100) cache.delete(cache.keys().next().value);
    return sendJson(res, 200, { books, total: Number(data.num_found || 0), source: 'open-library' });
  } catch (error) {
    console.error('[Open Library search]', error.message);
    return sendJson(res, 502, { error: 'Could not reach Open Library right now. Your built-in collection is still available.' });
  }
};
