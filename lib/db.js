const { MongoClient, ServerApiVersion } = require('mongodb');

let cachedClientPromise = globalThis.__smartAiMongoClientPromise;

async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    const error = new Error('MongoDB is not configured. Add MONGODB_URI to .env.local or Vercel Environment Variables.');
    error.code = 'MONGODB_NOT_CONFIGURED';
    throw error;
  }

  if (!cachedClientPromise) {
    const client = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true
      },
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 10000
    });

    cachedClientPromise = client.connect();
    globalThis.__smartAiMongoClientPromise = cachedClientPromise;
  }

  const client = await cachedClientPromise;
  return client.db(process.env.DB_NAME || 'smartai_library');
}

module.exports = { getDb };
