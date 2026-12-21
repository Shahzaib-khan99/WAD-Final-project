var shelfItems = [];
var shelfFilter = "all";
var shelfSort = "recent";

function getBookStatus(progress) {
  if (progress >= 100) return "completed";
  if (progress > 0) return "reading";
  return "want-to-read";
}

function renderShelfStats() {
  var totalPagesRead = 0;
  var reading = 0;
  var completed = 0;

  shelfItems.forEach(function (item) {
    totalPagesRead += Math.round(Number(item.book.pages || 0) * Number(item.progress || 0) / 100);
    if (item.progress > 0 && item.progress < 100) reading++;
    if (item.progress >= 100) completed++;
  });

  var stats = [
    ["▤", shelfItems.length, "Books on your shelf"],
    ["◷", reading, "Currently reading"],
    ["✓", completed, "Books completed"],
    ["⌁", totalPagesRead, "Pages read so far"]
  ];

  var grid = document.getElementById("stats-grid");
  grid.textContent = "";
  stats.forEach(function (item) {
    var card = createEl("div", "stat-card");
    card.appendChild(createEl("span", "stat-icon", item[0]));
    var text = createEl("div", "stat-copy");
    text.appendChild(createEl("strong", "stat-num", item[1]));
    text.appendChild(createEl("span", "stat-label", item[2]));
    card.appendChild(text);
    grid.appendChild(card);
  });

  document.getElementById("all-count").textContent = shelfItems.length;
  document.getElementById("want-count").textContent = shelfItems.filter(function (item) { return getBookStatus(item.progress) === "want-to-read"; }).length;
  document.getElementById("reading-count").textContent = reading;
  document.getElementById("completed-count").textContent = completed;
}

function makeShelfCard(entry) {
  var book = entry.book;
  var progress = Number(entry.progress || 0);
  var status = getBookStatus(progress);
  var card = createEl("article", "shelf-card");

  var cover = createEl("div", "shelf-cover");
  cover.appendChild(createBookCover(book));
  card.appendChild(cover);

  var info = createEl("div", "shelf-info");
  info.appendChild(createEl("span", "shelf-card-category", book.category || "Library book"));

  var badge = createEl("span", "status-pill " + status,
    status === "completed" ? "Finished" : status === "reading" ? "Currently reading" : "Want to read");
  info.appendChild(badge);
  info.appendChild(createEl("h3", "", book.title));
  info.appendChild(createEl("p", "book-author", "by " + book.author));
  info.appendChild(createEl("p", "shelf-book-meta", (book.pages || "—") + " pages · " + (book.isbn || "SmartAI collection")));
  if (book.shortSummary) {
    info.appendChild(createEl("p", "shelf-summary", book.shortSummary));
  }

  var progressHeading = createEl("div", "shelf-progress-heading");
  progressHeading.appendChild(createEl("span", "", "Reading progress"));
  progressHeading.appendChild(createEl("strong", "", progress + "%"));
  info.appendChild(progressHeading);

  var track = createEl("div", "progress-track");
  var fill = createEl("div", "progress-fill");
  fill.style.width = progress + "%";
  track.appendChild(fill);
  info.appendChild(track);

  var pagesRead = Math.round(Number(book.pages || 0) * progress / 100);
  info.appendChild(createEl("p", "progress-text", pagesRead + " of " + (book.pages || 0) + " pages completed"));

  var actions = createEl("div", "shelf-actions");
  if (progress === 0) {
    var start = createEl("button", "btn btn-small", "Start reading");
    start.type = "button";
    start.dataset.action = "progress";
    start.dataset.id = book.id;
    start.dataset.progress = "10";
    actions.appendChild(start);
  } else if (progress >= 100) {
    var restart = createEl("button", "btn btn-small btn-light", "Read again");
    restart.type = "button";
    restart.dataset.action = "progress";
    restart.dataset.id = book.id;
    restart.dataset.progress = "0";
    actions.appendChild(restart);
  } else if (progress < 100) {
    var next = createEl("button", "btn btn-small", "+10% progress");
    next.type = "button";
    next.dataset.action = "progress";
    next.dataset.id = book.id;
    next.dataset.progress = String(Math.min(100, progress + 10));
    actions.appendChild(next);

    var finish = createEl("button", "btn btn-small btn-light", "Mark finished");
    finish.type = "button";
    finish.dataset.action = "progress";
    finish.dataset.id = book.id;
    finish.dataset.progress = "100";
    actions.appendChild(finish);
  }

  actions.appendChild(createLink(pageUrl("study-hub") + "?bookId=" + book.id + "#assistant", "text-link", "Study with AI →"));
  var remove = createEl("button", "btn btn-small btn-light", "Remove");
  remove.type = "button";
  remove.dataset.action = "remove";
  remove.dataset.id = book.id;
  actions.appendChild(remove);

  info.appendChild(actions);
  card.appendChild(info);
  return card;
}

function renderShelf() {
  renderShelfStats();

  var entries = shelfItems.filter(function (item) {
    return shelfFilter === "all" || getBookStatus(item.progress) === shelfFilter;
  });

  entries.sort(function (a, b) {
    if (shelfSort === "title") return a.book.title.localeCompare(b.book.title);
    if (shelfSort === "progress") return b.progress - a.progress;
    return new Date(b.updatedAt || b.addedAt || 0) - new Date(a.updatedAt || a.addedAt || 0);
  });

  var grid = document.getElementById("shelf-grid");
  grid.textContent = "";
  entries.forEach(function (entry) {
    grid.appendChild(makeShelfCard(entry));
  });

  var noBooks = shelfItems.length === 0;
  document.getElementById("shelf-empty").hidden = !noBooks;
  document.getElementById("shelf-filter-empty").hidden = noBooks || entries.length !== 0;
  grid.hidden = noBooks || entries.length === 0;
  document.getElementById("shelf-results-info").textContent = shelfItems.length + " saved book(s) · " + entries.length + " shown";

  var tabs = document.querySelectorAll(".shelf-tab");
  tabs.forEach(function (tab) {
    tab.classList.toggle("active", tab.dataset.filter === shelfFilter);
  });
  lazyLoadImages(grid);
}

async function refreshShelf() {
  shelfItems = await loadMyShelfItems();
  renderShelf();

  var note = getShelfSyncStatus()
    ? "Your shelf is saved and synced with MongoDB Atlas."
    : "Your shelf is saved in this browser. Add MongoDB Atlas settings to sync it across devices.";
  showInlineNotice(document.getElementById("shelf-feedback"), note, "info");
}

async function changeShelfProgress(bookId, progress) {
  var result = await updateMyShelfProgress(bookId, progress);
  shelfItems = result.items || [];
  renderShelf();
  showInlineNotice(document.getElementById("shelf-feedback"), result.synced ? "Reading progress saved to your shelf." : "Progress saved on this browser. Atlas cloud sync is not connected yet.", "success");
}

async function deleteShelfBook(bookId) {
  var result = await removeMyShelfBook(bookId);
  shelfItems = result.items || [];
  renderShelf();
  showInlineNotice(document.getElementById("shelf-feedback"), "Book removed from your shelf.", "success");
}

document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("shelf-sort").addEventListener("change", function () {
    shelfSort = this.value;
    renderShelf();
  });

  document.querySelectorAll(".shelf-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      shelfFilter = this.dataset.filter;
      renderShelf();
    });
  });

  document.getElementById("shelf-grid").addEventListener("click", function (event) {
    var button = event.target.closest("button[data-action]");
    if (!button) return;
    var bookId = button.dataset.id;
    if (button.dataset.action === "progress") {
      changeShelfProgress(bookId, Number(button.dataset.progress));
    }
    if (button.dataset.action === "remove") {
      deleteShelfBook(bookId);
    }
  });

  refreshShelf();
});
