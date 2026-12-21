var discoverBooks = window.books || [];
var visibleBooks = discoverBooks.slice();
var shelfItems = [];
var discoverSearchTimer = null;
var discoverSearchNumber = 0;

function shelfBookIds() {
  return shelfItems.map(function (item) { return String(item.book.id); });
}

function discoverCard(book) {
  var saved = shelfBookIds().indexOf(String(book.id)) !== -1;
  var card = createEl("article", "discover-card");
  if (saved) card.classList.add("selected");

  var cover = createEl("div", "discover-cover");
  cover.appendChild(createBookCover(book));
  card.appendChild(cover);

  var info = createEl("div", "discover-info");
  var category = book.source === "open-library" ? "OPEN LIBRARY" : String(book.category || "LIBRARY BOOK").toUpperCase();
  info.appendChild(createEl("span", "book-category", category));
  info.appendChild(createEl("h2", "", book.title));
  info.appendChild(createEl("p", "book-author", "by " + (book.author || "Author not listed")));

  var meta = [];
  if (book.firstPublishYear) meta.push(String(book.firstPublishYear));
  if (book.pages) meta.push(book.pages + " pages");
  if (book.editionCount) meta.push(book.editionCount + " editions");
  info.appendChild(createEl("p", "book-meta", meta.join(" · ") || "Book catalogue record"));
  info.appendChild(createEl("p", "book-summary", book.shortSummary || "Open the book record to view more details and available editions."));

  var actions = createEl("div", "card-actions");
  var add = createEl("button", "btn btn-small " + (saved ? "btn-light" : ""), saved ? "✓ Added to My Shelf" : "Add to My Shelf");
  add.type = "button";
  add.disabled = saved;
  add.dataset.action = "add-to-shelf";
  add.dataset.id = String(book.id);
  actions.appendChild(add);

  var recordUrl = book.archiveId
    ? "https://archive.org/details/" + encodeURIComponent(book.archiveId)
    : (book.openLibraryUrl || (book.isbn ? "https://openlibrary.org/isbn/" + encodeURIComponent(book.isbn) : "https://openlibrary.org/search?q=" + encodeURIComponent(book.title)));
  var recordLabel = book.archiveId && book.hasFullText ? "Check online copy ↗" : "View book record ↗";
  var record = createLink(recordUrl, "text-link", recordLabel);
  record.target = "_blank";
  record.rel = "noopener noreferrer";
  actions.appendChild(record);

  info.appendChild(actions);
  card.appendChild(info);
  return card;
}

function renderBooks() {
  var list = document.getElementById("book-list");
  list.textContent = "";
  visibleBooks.forEach(function (book) {
    list.appendChild(discoverCard(book));
  });
  document.getElementById("no-books").hidden = visibleBooks.length !== 0;
  lazyLoadImages(list);
}

function renderShelfPreview() {
  var pages = shelfItems.reduce(function (sum, item) {
    return sum + Number(item.book.pages || 0);
  }, 0);
  var stats = document.getElementById("summary-stats");
  stats.textContent = "";

  var count = createEl("div", "", "Books saved");
  count.appendChild(createEl("strong", "", shelfItems.length));
  var pageCount = createEl("div", "", "Pages in your list");
  pageCount.appendChild(createEl("strong", "", pages));
  stats.appendChild(count);
  stats.appendChild(pageCount);

  var list = document.getElementById("shortlist-list");
  list.textContent = "";
  if (!shelfItems.length) {
    list.appendChild(createEl("li", "shelf-preview-empty", "Your shelf is empty. Add any book and it will appear here."));
  } else {
    shelfItems.slice(0, 5).forEach(function (item) {
      var row = createEl("li", "shelf-preview-row");
      var details = createEl("span", "shelf-preview-details", item.book.title);
      details.appendChild(createEl("small", "shelf-preview-progress", item.progress + "% complete"));
      row.appendChild(details);

      var remove = createEl("button", "btn btn-small btn-light", "Remove");
      remove.type = "button";
      remove.dataset.action = "remove-from-shelf";
      remove.dataset.id = String(item.book.id);
      row.appendChild(remove);
      list.appendChild(row);
    });
  }

  var syncNote = document.getElementById("shelf-sync-note");
  if (syncNote) {
    syncNote.textContent = getShelfSyncStatus()
      ? "Saved in this browser and synced with MongoDB Atlas."
      : "Saved automatically in this browser. Atlas cloud sync is available when configured.";
  }
}

async function runDiscoverSearch(query) {
  var searchNumber = ++discoverSearchNumber;
  var cleanQuery = String(query || "").trim();
  var field = document.getElementById("discover-search-field").value;
  var info = document.getElementById("results-info");

  if (!cleanQuery) {
    visibleBooks = discoverBooks.slice();
    info.textContent = "Showing all " + visibleBooks.length + " books in the SmartAI collection";
    renderBooks();
    return;
  }

  info.textContent = "Searching book titles and authors…";
  try {
    var result = await searchBookCatalogue(cleanQuery, field);
    if (searchNumber !== discoverSearchNumber) return;
    visibleBooks = result.books || [];
    info.textContent = visibleBooks.length + " result(s) for “" + cleanQuery + "”";
    if (result.source === "local-only" && result.error) {
      showInlineNotice(document.getElementById("discover-feedback"), "Open Library could not be reached. Showing matches from the local collection only.", "info");
    } else {
      var notice = document.querySelector("#discover-feedback .inline-notice");
      if (notice) notice.remove();
    }
    renderBooks();
  } catch (error) {
    if (searchNumber !== discoverSearchNumber) return;
    visibleBooks = [];
    info.textContent = "Search could not be completed";
    renderBooks();
  }
}

async function loadDiscoverData() {
  try {
    discoverBooks = await getDatabaseBooks();
    if (!discoverBooks.length) discoverBooks = window.books || [];
    window.books = discoverBooks;
  } catch (error) {
    discoverBooks = window.books || [];
    showInlineNotice(document.getElementById("discover-feedback"), "Showing the built-in SmartAI collection. External search uses the free Open Library catalogue.", "info");
  }

  visibleBooks = discoverBooks.slice();
  shelfItems = await loadMyShelfItems();
  document.getElementById("results-info").textContent = "Showing all " + visibleBooks.length + " books in the SmartAI collection";
  renderShelfPreview();
  renderBooks();
}

async function addBookToShelf(bookId, button) {
  var book = visibleBooks.find(function (item) { return String(item.id) === String(bookId); });
  if (!book) return;
  var alreadySaved = shelfBookIds().indexOf(String(bookId)) !== -1;
  if (button) {
    button.disabled = true;
    button.textContent = "Saving…";
  }

  var result = await addBookToMyShelf(bookId, book, alreadySaved);
  shelfItems = result.items || readLocalShelf();
  renderShelfPreview();
  renderBooks();

  if (result.alreadySaved) {
    showInlineNotice(document.getElementById("discover-feedback"), "This book is already on your shelf.", "info");
  } else if (result.synced) {
    showInlineNotice(document.getElementById("discover-feedback"), "Book added to My Shelf and synced with MongoDB Atlas.", "success");
  } else {
    showInlineNotice(document.getElementById("discover-feedback"), "Book added to My Shelf. It is saved in this browser.", "success");
  }
}

async function removeBookFromShelf(bookId) {
  var result = await removeMyShelfBook(bookId);
  shelfItems = result.items || [];
  renderShelfPreview();
  renderBooks();
}

document.addEventListener("DOMContentLoaded", function () {
  var list = document.getElementById("book-list");
  var savedList = document.getElementById("shortlist-list");
  var form = document.getElementById("discover-search-form");
  var input = document.getElementById("discover-search-input");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    window.clearTimeout(discoverSearchTimer);
    runDiscoverSearch(input.value);
  });

  input.addEventListener("input", function () {
    window.clearTimeout(discoverSearchTimer);
    discoverSearchTimer = window.setTimeout(function () {
      runDiscoverSearch(input.value);
    }, 550);
  });

  list.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;
    if (button.dataset.action === "add-to-shelf") addBookToShelf(button.dataset.id, button);
  });

  savedList.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-action]");
    if (button && button.dataset.action === "remove-from-shelf") removeBookFromShelf(button.dataset.id);
  });

  loadDiscoverData();
});
