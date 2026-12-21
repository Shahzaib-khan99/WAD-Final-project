var features = [
  {
    title: "Discover knowledge",
    text: "Explore a hand-picked collection of technology, science, fiction, history and personal-growth books.",
    link: "Explore books →",
    page: "discover",
    image: "assets/features/discover-books.jpg",
    alt: "Open books on a library table beside shelves of books"
  },
  {
    title: "Manage your reading shelf",
    text: "Keep every selected title in one place, update your reading progress and track completed books.",
    link: "Open my shelf →",
    page: "shelf",
    image: "assets/features/shelf-management.jpg",
    alt: "Books arranged on a desk in a warm, green library"
  },
  {
    title: "Learn with SmartAI",
    text: "Ask questions about a selected book, get clear explanations and generate practice quizzes.",
    link: "Visit study hub →",
    page: "study-hub",
    image: "assets/features/study-hub.jpg",
    alt: "Study and science resources in a modern learning space"
  }
];

function homeBookCard(book) {
  var card = createEl("article", "book-card");
  var coverBox = createEl("div", "book-card-cover");
  coverBox.appendChild(createBookCover(book));
  card.appendChild(coverBox);

  var info = createEl("div", "book-card-info");
  info.appendChild(createEl("span", "book-category", book.source === "open-library" ? "Open Library" : book.category));
  info.appendChild(createEl("h3", "", book.title));
  info.appendChild(createEl("p", "book-author", book.author || "Author not listed"));
  info.appendChild(createEl("p", "book-summary", book.shortSummary || (book.firstPublishYear ? "First published " + book.firstPublishYear : "Explore this title in the book catalogue.")));

  var actions = createEl("div", "home-result-actions");
  var recordUrl = book.archiveId
    ? "https://archive.org/details/" + encodeURIComponent(book.archiveId)
    : (book.openLibraryUrl || (book.isbn ? "https://openlibrary.org/isbn/" + encodeURIComponent(book.isbn) : pageUrl("discover")));
  var recordText = book.source === "open-library"
    ? (book.hasFullText ? "Check online copy ↗" : "View book record ↗")
    : "View in Discover →";
  var link = createLink(recordUrl, "text-link", recordText);
  if (book.source === "open-library") {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  actions.appendChild(link);

  var isSaved = readLocalShelf().some(function (item) { return String(item.book.id) === String(book.id); });
  var add = createEl("button", "btn btn-small " + (isSaved ? "btn-light" : ""), isSaved ? "Saved to My Shelf" : "Add to My Shelf");
  add.type = "button";
  add.disabled = isSaved;
  add.dataset.action = "home-add-shelf";
  add.dataset.id = String(book.id);
  actions.appendChild(add);
  info.appendChild(actions);
  card.appendChild(info);
  return card;
}

function featureCard(feature) {
  var card = createLink(pageUrl(feature.page), "feature-card", "");
  var visual = createEl("div", "feature-card-visual");
  var image = createEl("img", "feature-card-image");
  image.src = getRoot() + "assets/cover-placeholder.svg";
  image.dataset.src = getRoot() + feature.image;
  image.alt = feature.alt;
  image.loading = "lazy";
  image.decoding = "async";
  visual.appendChild(image);
  card.appendChild(visual);
  var content = createEl("div", "feature-card-content");
  content.appendChild(createEl("h3", "", feature.title));
  content.appendChild(createEl("p", "", feature.text));
  content.appendChild(createEl("span", "feature-card-link", feature.link));
  card.appendChild(content);
  return card;
}

function drawHomeBooks(collection) {
  var trendingGrid = document.getElementById("trending-grid");
  trendingGrid.textContent = "";
  collection.filter(function (book) { return book.trending; }).forEach(function (book) {
    trendingGrid.appendChild(homeBookCard(book));
  });
  if (!trendingGrid.children.length) {
    collection.slice(0, 3).forEach(function (book) { trendingGrid.appendChild(homeBookCard(book)); });
  }
  lazyLoadImages(trendingGrid);
}

document.addEventListener("DOMContentLoaded", async function () {
  var featuresGrid = document.getElementById("features-grid");
  features.forEach(function (feature) { featuresGrid.appendChild(featureCard(feature)); });
  lazyLoadImages(featuresGrid);

  var collection = window.books || [];
  try {
    var databaseBooks = await getDatabaseBooks();
    if (databaseBooks.length) collection = databaseBooks;
    window.books = collection;
  } catch (error) {
    console.warn("Using the built-in book collection:", error.message);
  }
  drawHomeBooks(collection);

  var form = document.getElementById("home-search-form");
  var input = document.getElementById("home-search");
  var field = document.getElementById("home-search-field");
  var searchSection = document.getElementById("search-section");
  var trendingSection = document.getElementById("trending-section");
  var searchGrid = document.getElementById("search-grid");
  var searchInfo = document.getElementById("search-info");
  var emptyMessage = document.getElementById("search-empty");
  var searchNumber = 0;
  var searchTimer = null;

  async function searchBooks() {
    var query = input.value.trim();
    var current = ++searchNumber;
    if (!query) {
      searchSection.hidden = true;
      trendingSection.hidden = false;
      return;
    }

    searchSection.hidden = false;
    trendingSection.hidden = true;
    searchInfo.textContent = "Searching book titles and authors…";
    searchGrid.textContent = "";

    var result = await searchBookCatalogue(query, field.value);
    if (current !== searchNumber) return;
    searchGrid.textContent = "";
    window.currentHomeSearchResults = result.books || [];
    (result.books || []).forEach(function (book) { searchGrid.appendChild(homeBookCard(book)); });
    searchInfo.textContent = (result.books || []).length + " result(s) for “" + query + "”";
    if (result.source === "local-only" && result.error) searchInfo.textContent += " · Open Library is unavailable, showing local matches";
    emptyMessage.hidden = (result.books || []).length !== 0;
    lazyLoadImages(searchGrid);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    window.clearTimeout(searchTimer);
    searchBooks();
    searchSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  input.addEventListener("input", function () {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(searchBooks, 550);
  });
  field.addEventListener("change", function () {
    if (input.value.trim()) searchBooks();
  });

  async function saveHomeBook(event) {
    var button = event.target.closest("button[data-action='home-add-shelf']");
    if (!button || button.disabled) return;
    var book = (window.currentHomeSearchResults || []).find(function (item) { return String(item.id) === String(button.dataset.id); });
    if (!book) book = findBookById(button.dataset.id);
    if (!book) return;
    button.disabled = true;
    button.textContent = "Saving…";
    var saved = await addBookToMyShelf(book.id, book);
    button.textContent = saved.alreadySaved ? "Already saved" : "Added to My Shelf";
  }

  searchGrid.addEventListener("click", saveHomeBook);
  document.getElementById("trending-grid").addEventListener("click", saveHomeBook);

  document.getElementById("clear-search").addEventListener("click", function () {
    input.value = "";
    searchBooks();
    input.focus();
  });
});
