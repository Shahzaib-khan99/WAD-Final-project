const assert = require('node:assert/strict');

process.env.GEMINI_API_KEY = 'test-key-only';
process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';

const aiRoute = require('../lib/routes/ai');

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader: function (name, value) { this.headers[name] = value; },
    status: function (code) { this.statusCode = code; return this; },
    json: function (body) { this.payload = body; return this; }
  };
}

async function runRoute(body, visitorId) {
  const response = makeResponse();
  const request = {
    method: 'POST',
    headers: { 'x-library-visitor': visitorId },
    body: body
  };
  await aiRoute(request, response);
  return response;
}

async function testNormalAnswer() {
  const originalFetch = global.fetch;
  let requestData;

  global.fetch = async function (url, options) {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    assert.equal(options.headers['x-goog-api-key'], 'test-key-only');
    requestData = JSON.parse(options.body);
    return new Response(JSON.stringify({
      candidates: [{
        content: { role: 'model', parts: [{ text: 'Arrays store multiple values in one variable.' }] },
        finishReason: 'STOP'
      }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const response = await runRoute({ message: 'Explain JavaScript arrays.' }, 'test-normal-visitor');
    assert.equal(response.statusCode, 200);
    assert.match(response.payload.answer, /Arrays store multiple values/);
    assert.equal(requestData.generationConfig.thinkingConfig.thinkingLevel, 'LOW');
    assert.equal(requestData.systemInstruction.parts.length, 1);
  } finally {
    global.fetch = originalFetch;
  }
}

async function testCatalogueToolRound() {
  const originalFetch = global.fetch;
  const requests = [];

  global.fetch = async function (url, options) {
    const requestData = JSON.parse(options.body);
    requests.push(requestData);

    if (requests.length === 1) {
      return new Response(JSON.stringify({
        candidates: [{
          content: {
            role: 'model',
            parts: [{
              functionCall: {
                name: 'search_library_books',
                args: { query: 'Clean Code' },
                id: 'call-smartai-1'
              }
            }]
          },
          finishReason: 'STOP'
        }]
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      candidates: [{
        content: { role: 'model', parts: [{ text: 'Clean Code by Robert C. Martin is a useful software-development book.' }] },
        finishReason: 'STOP'
      }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const response = await runRoute({ message: 'Recommend a book about clean code.' }, 'test-tool-visitor');
    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.usedLibrarySearch, true);
    assert.match(response.payload.answer, /Clean Code/);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].tools[0].functionDeclarations[0].name, 'search_library_books');
    assert.equal(requests[1].tools[0].functionDeclarations[0].name, 'search_library_books');
    assert.equal(requests[1].generationConfig.thinkingConfig.thinkingLevel, 'LOW');

    const modelTurn = requests[1].contents.find(function (item) {
      return item.role === 'model' && item.parts.some(function (part) { return part.functionCall; });
    });
    assert.ok(modelTurn);

    const toolTurn = requests[1].contents.find(function (item) {
      return item.role === 'user' && item.parts.some(function (part) { return part.functionResponse; });
    });
    assert.ok(toolTurn);
    assert.equal(toolTurn.parts[0].functionResponse.name, 'search_library_books');
    assert.match(JSON.stringify(toolTurn.parts[0].functionResponse.response), /Clean Code/);
  } finally {
    global.fetch = originalFetch;
  }
}

async function testInvalidKeyMessage() {
  const originalFetch = global.fetch;
  global.fetch = async function () {
    return new Response(JSON.stringify({
      error: { message: 'API key not valid.' }
    }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  };

  const originalConsoleError = console.error;
  try {
    console.error = function () {};
    const response = await runRoute({ message: 'Explain JavaScript arrays.' }, 'test-invalid-key-visitor');
    assert.equal(response.statusCode, 502);
    assert.equal(response.payload.code, 'GEMINI_KEY_ERROR');
    assert.match(response.payload.error, /Check GEMINI_API_KEY/);
  } finally {
    console.error = originalConsoleError;
    global.fetch = originalFetch;
  }
}

async function main() {
  await testNormalAnswer();
  await testCatalogueToolRound();
  await testInvalidKeyMessage();
  console.log('AI route tests passed.');
  console.log('- standard Gemini generateContent request works');
  console.log('- low thinking level is sent for faster study answers');
  console.log('- catalogue tool calls and responses complete the second model turn');
  console.log('- invalid API keys produce a clear setup message');
}

main().catch(function (error) {
  console.error('AI route tests failed:', error.message);
  process.exit(1);
});
