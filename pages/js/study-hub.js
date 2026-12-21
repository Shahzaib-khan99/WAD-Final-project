var studyBooks = window.books || [];
var conversationHistory = [];
var lastFailedRequest = null;

function appendAiMessage(role, content, options) {
  var settings = options || {};
  var container = document.getElementById('ai-messages');
  var message = createEl('article', 'ai-message ' + role);
  var avatar = createEl('div', 'ai-message-avatar', role === 'user' ? 'You' : 'S');
  var body = createEl('div', 'ai-message-body');
  var meta = createEl('div', 'ai-message-meta');
  var label = createEl('span', 'ai-message-label', role === 'user' ? 'You' : 'SmartAI');
  var text = createEl('p', 'ai-message-text', content);

  meta.appendChild(label);
  meta.appendChild(createEl('span', 'ai-message-time', role === 'user' ? 'You asked' : 'Study assistant'));
  body.appendChild(meta);
  body.appendChild(text);
  message.appendChild(avatar);
  message.appendChild(body);

  if (settings.retry) {
    var retry = createEl('button', 'ai-retry-button', 'Try again');
    retry.type = 'button';
    retry.dataset.action = 'retry';
    message.appendChild(retry);
  }

  container.appendChild(message);
  container.scrollTop = container.scrollHeight;
  return message;
}

function appendTypingMessage() {
  var container = document.getElementById('ai-messages');
  var message = createEl('article', 'ai-message assistant ai-typing-message');
  var avatar = createEl('div', 'ai-message-avatar', 'S');
  var body = createEl('div', 'ai-message-body');
  var meta = createEl('div', 'ai-message-meta');
  meta.appendChild(createEl('span', 'ai-message-label', 'SmartAI'));
  meta.appendChild(createEl('span', 'ai-message-time', 'Preparing your answer'));
  body.appendChild(meta);

  var dots = createEl('div', 'ai-typing-dots');
  dots.setAttribute('aria-label', 'Gemini is preparing a response');
  dots.appendChild(createEl('span'));
  dots.appendChild(createEl('span'));
  dots.appendChild(createEl('span'));
  body.appendChild(dots);
  message.appendChild(avatar);
  message.appendChild(body);
  container.appendChild(message);
  container.scrollTop = container.scrollHeight;
  return message;
}

function selectedBookContext() {
  var select = document.getElementById('ai-book-context');
  var id = Number(select.value);
  return { bookId: id || null };
}

function getShelfForAgent() {
  return readLocalShelf().slice(0, 8).map(function (item) {
    return {
      title: item.book.title,
      category: item.book.category,
      progress: item.progress
    };
  });
}

async function sendToAgent(message, mode, historyOverride) {
  var context = selectedBookContext();
  var payload = {
    message: message,
    mode: mode || 'chat',
    bookId: context.bookId,
    shelfContext: getShelfForAgent(),
    history: mode === 'quiz' ? [] : (historyOverride || conversationHistory.slice(-6))
  };

  return libraryApi('/api/ai', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

async function loadStudyBooks() {
  try {
    studyBooks = await getDatabaseBooks();
  } catch (error) {
    studyBooks = window.books || [];
  }
  if (!studyBooks.length) studyBooks = window.books || [];
  window.books = studyBooks;

  var select = document.getElementById('ai-book-context');
  studyBooks.forEach(function (book) {
    var option = createEl('option', '', book.title + ' — ' + book.author);
    option.value = book.id;
    select.appendChild(option);
  });

  var requestedId = Number(new URLSearchParams(window.location.search).get('bookId'));
  if (requestedId && studyBooks.some(function (book) { return Number(book.id) === requestedId; })) {
    select.value = String(requestedId);
  }
}

function renderDictionary() {
  var words = ['resilient', 'concise', 'ambiguous', 'pragmatic', 'empirical'];
  var container = document.getElementById('dictionary-quick-words');
  container.textContent = '';

  words.forEach(function (word) {
    var button = createEl('button', 'dict-word-chip', word);
    button.type = 'button';
    button.dataset.word = word;
    container.appendChild(button);
  });
}

function showDictionaryMessage(message, isError) {
  var result = document.getElementById('dict-result');
  result.textContent = '';
  result.appendChild(createEl('p', isError ? 'dict-error' : 'dict-placeholder', message));
}

async function lookupDictionaryWord(word) {
  var cleanWord = String(word || '').trim();
  if (!cleanWord) return;

  var result = document.getElementById('dict-result');
  result.textContent = '';
  result.appendChild(createEl('p', 'dict-placeholder', 'Looking up “' + cleanWord + '”…'));

  try {
    var response = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(cleanWord));
    if (!response.ok) throw new Error('No English definition was found for this word.');
    var entries = await response.json();
    var entry = entries[0];
    if (!entry) throw new Error('No definition was found.');

    result.textContent = '';
    var top = createEl('div', 'dict-result-top');
    var wordLine = createEl('div', 'dict-word-line');
    wordLine.appendChild(createEl('h3', 'dict-result-word', entry.word || cleanWord));
    if (entry.phonetic) wordLine.appendChild(createEl('span', 'dict-phonetic', entry.phonetic));
    top.appendChild(wordLine);

    var audioUrl = '';
    (entry.phonetics || []).some(function (phonetic) {
      if (phonetic.audio) { audioUrl = phonetic.audio; return true; }
      return false;
    });
    if (audioUrl) {
      var audio = createEl('audio', 'dict-audio');
      audio.controls = true;
      audio.src = audioUrl;
      audio.preload = 'none';
      top.appendChild(audio);
    }
    result.appendChild(top);

    (entry.meanings || []).slice(0, 5).forEach(function (meaning) {
      var group = createEl('section', 'dict-meaning');
      group.appendChild(createEl('h4', 'dict-part-of-speech', meaning.partOfSpeech || 'Meaning'));
      (meaning.definitions || []).slice(0, 3).forEach(function (definition, index) {
        var item = createEl('div', 'dict-definition');
        item.appendChild(createEl('p', '', (index + 1) + '. ' + definition.definition));
        if (definition.example) item.appendChild(createEl('p', 'dict-example', 'Example: “' + definition.example + '”'));
        group.appendChild(item);
      });
      if (meaning.synonyms && meaning.synonyms.length) {
        group.appendChild(createEl('p', 'dict-related', 'Synonyms: ' + meaning.synonyms.slice(0, 6).join(', ')));
      }
      result.appendChild(group);
    });
    document.getElementById('dictionary-word').value = cleanWord;
  } catch (error) {
    showDictionaryMessage(error.message || 'Dictionary service is not available right now. Please try again.', true);
  }
}

function setAiStatus(message, isError, shortLabel) {
  var status = document.getElementById('ai-status');
  var pill = document.getElementById('ai-connection-pill');
  status.textContent = message;
  status.classList.toggle('error', Boolean(isError));
  if (pill) {
    pill.classList.toggle('is-error', Boolean(isError));
    pill.classList.toggle('is-ready', !isError);
    var label = pill.querySelector('span:last-child');
    if (label) label.textContent = shortLabel || (isError ? 'Connection issue' : 'Ready');
  }
}

function clearConversation() {
  conversationHistory = [];
  lastFailedRequest = null;
  var messages = document.getElementById('ai-messages');
  messages.textContent = '';
  appendAiMessage('assistant', 'Conversation cleared. What would you like to learn today?');
  setAiStatus('Gemini is ready for your next question.', false);
}

async function runChatRequest(message, previousHistory) {
  var sendButton = document.getElementById('ai-send');
  var question = document.getElementById('ai-question');
  var loading = appendTypingMessage();
  sendButton.disabled = true;
  sendButton.innerHTML = '<span>Thinking…</span><span aria-hidden="true">···</span>';
  setAiStatus('Sending your question to Gemini. Please keep this page open.', false, 'Connecting');
  var slowMessageTimer = setTimeout(function () {
    var timeLabel = loading.querySelector('.ai-message-time');
    if (timeLabel) timeLabel.textContent = 'Gemini is preparing a detailed answer';
    setAiStatus('Gemini is taking a little longer. Your request is still running.', false, 'Working');
  }, 10000);

  try {
    var result = await sendToAgent(message, 'chat', previousHistory);
    loading.remove();
    appendAiMessage('assistant', result.answer);
    conversationHistory.push({ role: 'assistant', content: result.answer });
    conversationHistory = conversationHistory.slice(-12);
    lastFailedRequest = null;
    setAiStatus(result.usedLibrarySearch ? 'Answer ready · library catalogue searched' : 'Answer ready · ' + (result.model || 'Google Gemini'), false, 'Connected');
  } catch (error) {
    loading.remove();
    if (conversationHistory.length && conversationHistory[conversationHistory.length - 1].role === 'user' && conversationHistory[conversationHistory.length - 1].content === message) {
      conversationHistory.pop();
    }
    lastFailedRequest = { message: message, history: previousHistory };
    appendAiMessage('error', error.message || 'The AI request could not be completed.', { retry: true });
    setAiStatus('The request failed. Read the error below and use Try again after fixing it.', true, 'Needs attention');
  } finally {
    clearTimeout(slowMessageTimer);
    sendButton.disabled = false;
    sendButton.innerHTML = '<span>Send</span><span aria-hidden="true">➜</span>';
    question.focus();
  }
}

document.addEventListener('DOMContentLoaded', function () {
  var chatForm = document.getElementById('ai-chat-form');
  var question = document.getElementById('ai-question');
  var sendButton = document.getElementById('ai-send');
  var quizForm = document.getElementById('quiz-form');
  var quizButton = document.getElementById('quiz-button');
  var quizResult = document.getElementById('quiz-result');

  loadStudyBooks();
  renderDictionary();

  document.getElementById('dictionary-search-form').addEventListener('submit', function (event) {
    event.preventDefault();
    lookupDictionaryWord(document.getElementById('dictionary-word').value);
  });

  document.getElementById('dictionary-quick-words').addEventListener('click', function (event) {
    var button = event.target.closest('button[data-word]');
    if (button) lookupDictionaryWord(button.dataset.word);
  });

  libraryApi('/api/health').then(function (status) {
    if (status.aiConfigured) {
      setAiStatus('Gemini API key found. Send a question to verify the live connection.', false, 'Key detected');
    } else {
      setAiStatus('Add GEMINI_API_KEY in .env.local, then restart the server.', true, 'Not configured');
    }
  }).catch(function () {
    setAiStatus('Backend is offline. Start the website with npm run dev.', true, 'Backend offline');
  });

  document.querySelectorAll('button[data-prompt]').forEach(function (button) {
    button.addEventListener('click', function () {
      question.value = button.dataset.prompt;
      question.focus();
    });
  });

  document.getElementById('clear-chat').addEventListener('click', clearConversation);

  document.getElementById('ai-messages').addEventListener('click', function (event) {
    var retryButton = event.target.closest('button[data-action="retry"]');
    if (!retryButton || !lastFailedRequest) return;
    runChatRequest(lastFailedRequest.message, lastFailedRequest.history);
  });

  question.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      chatForm.requestSubmit();
    }
  });

  chatForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var message = question.value.trim();
    if (!message || sendButton.disabled) return;

    var previousHistory = conversationHistory.slice(-6);
    appendAiMessage('user', message);
    conversationHistory.push({ role: 'user', content: message });
    conversationHistory = conversationHistory.slice(-12);
    question.value = '';
    runChatRequest(message, previousHistory);
  });

  quizForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    var topic = document.getElementById('quiz-topic').value.trim();
    if (!topic) return;

    quizButton.disabled = true;
    quizButton.textContent = 'Generating…';
    quizResult.hidden = true;
    showInlineNotice(document.getElementById('quiz-feedback'), 'Gemini is creating your five-question quiz…', 'info');

    try {
      var result = await sendToAgent(topic, 'quiz');
      quizResult.textContent = result.answer;
      quizResult.hidden = false;
      showInlineNotice(document.getElementById('quiz-feedback'), 'Your quiz is ready. Try answering before checking the answer key.', 'success');
    } catch (error) {
      showInlineNotice(document.getElementById('quiz-feedback'), error.message || 'The quiz could not be generated. Please try again.', 'error');
    } finally {
      quizButton.disabled = false;
      quizButton.textContent = 'Generate quiz';
    }
  });
});
