const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const errors = [];
const required = [
  'index.html', 'index.js', 'index.css', 'data/books.js', 'data/books.json',
  'api/index.js', 'lib/routes/catalogue-search.js', 'assets/dictionary-icon.svg', 'assets/features/study-hub-main.jpg', 'lib/routes/books.js', 'lib/routes/auth.js', 'lib/routes/shelf.js', 'lib/routes/ai.js', 'lib/routes/forms.js', 'lib/routes/health.js', 'server.js', 'formValidation/submission.js',
  'lib/db.js', 'lib/auth.js', 'PROMPTS.md'
];

required.forEach((file) => {
  if (!fs.existsSync(path.join(root, file))) errors.push('Missing required file: ' + file);
});

let books = [];
try {
  books = JSON.parse(fs.readFileSync(path.join(root, 'data/books.json'), 'utf8'));
  if (books.length !== 32) errors.push('Expected 32 books in data/books.json, found ' + books.length);
  const ids = new Set();
  books.forEach((book) => {
    if (ids.has(book.id)) errors.push('Duplicate book ID: ' + book.id);
    ids.add(book.id);
    if (book.cover && !fs.existsSync(path.join(root, book.cover))) errors.push('Missing cover for ' + book.title + ': ' + book.cover);
  });
} catch (error) {
  errors.push('Could not parse data/books.json: ' + error.message);
}

function walk(directory) {
  fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', '.vercel'].includes(entry.name)) walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      const check = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
      if (check.status !== 0) errors.push('JavaScript syntax error in ' + path.relative(root, full) + ': ' + (check.stderr || check.stdout).trim());
    }
  });
}
walk(root);

if (errors.length) {
  console.error('Project checks failed:');
  errors.forEach((error) => console.error('- ' + error));
  process.exit(1);
}

console.log('Project checks passed.');
console.log('- ' + books.length + ' catalogue records validated');
console.log('- all linked cover images exist');
console.log('- JavaScript files pass node --check');
console.log('- Assignment 4 backend files and PROMPTS.md are present');
