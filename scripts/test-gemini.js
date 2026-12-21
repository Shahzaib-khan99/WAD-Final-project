const fs = require('node:fs');
const path = require('node:path');

function loadLocalEnvironment() {
  const file = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(file)) {
    console.error('Could not find .env.local. Copy .env.example to .env.local first.');
    process.exit(1);
  }

  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach(function (line) {
    const value = line.trim();
    if (!value || value.startsWith('#')) return;
    const divider = value.indexOf('=');
    if (divider < 1) return;

    const name = value.slice(0, divider).trim();
    let setting = value.slice(divider + 1).trim();
    if ((setting.startsWith('"') && setting.endsWith('"')) || (setting.startsWith("'") && setting.endsWith("'"))) {
      setting = setting.slice(1, -1);
    }
    if (!process.env[name]) process.env[name] = setting;
  });
}

function showProviderError(status, data) {
  const message = data && data.error && data.error.message;
  console.error('Gemini API test failed. HTTP ' + status + '.');
  if (message) console.error('Google message: ' + message);

  if (status === 400) console.error('Check GEMINI_MODEL and the request format.');
  if (status === 401 || status === 403) console.error('Check that GEMINI_API_KEY is a valid Google AI Studio API key and has Gemini API access.');
  if (status === 404) console.error('The selected model or API endpoint was not found. Check GEMINI_MODEL.');
  if (status === 429) console.error('The Gemini request quota or rate limit has been reached. Check AI Studio usage.');
  if (status >= 500) console.error('Google Gemini may be temporarily unavailable. Try again shortly.');
}

async function main() {
  loadLocalEnvironment();

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  if (!apiKey || apiKey.includes('your_') || apiKey.includes('PASTE_')) {
    console.error('GEMINI_API_KEY is empty or still contains a placeholder in .env.local.');
    process.exit(1);
  }

  console.log('Checking Google Gemini connection...');
  console.log('Model: ' + model);
  console.log('API key: present (value hidden)');

  let response;
  try {
    response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: 'You are a connection test. Reply briefly and follow the user request exactly.' }]
        },
        contents: [{
          role: 'user',
          parts: [{ text: 'Reply with exactly: SmartAI Gemini connection is working.' }]
        }],
        generationConfig: {
          thinkingConfig: { thinkingLevel: 'LOW' }
        }
      }),
      signal: AbortSignal.timeout(30000)
    });
  } catch (error) {
    console.error('Could not reach Google Gemini: ' + error.message);
    process.exit(1);
  }

  const data = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    showProviderError(response.status, data);
    process.exit(1);
  }

  const candidate = data.candidates && data.candidates[0];
  const parts = candidate && candidate.content && Array.isArray(candidate.content.parts)
    ? candidate.content.parts
    : [];
  const answer = parts.filter(function (part) {
    return part && typeof part.text === 'string' && part.text.trim();
  }).map(function (part) {
    return part.text.trim();
  }).join('\n').trim();

  if (!answer) {
    console.error('Gemini accepted the request but did not return a text answer.');
    if (data.promptFeedback && data.promptFeedback.blockReason) {
      console.error('Prompt blocked: ' + data.promptFeedback.blockReason);
    }
    process.exit(1);
  }

  console.log('Gemini connection successful.');
  console.log('Response: ' + answer);
}

main().catch(function (error) {
  console.error('Gemini test failed: ' + error.message);
  process.exit(1);
});
