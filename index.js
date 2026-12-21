function getRoot() {
  return document.body.dataset.root || "";
}

var visitorIdMemory = "";
var shelfDatabaseAvailable = false;

function getVisitorId() {
  if (visitorIdMemory) return visitorIdMemory;

  try {
    visitorIdMemory = localStorage.getItem("smartai_library_visitor_id") || "";
    if (!visitorIdMemory) {
      visitorIdMemory = window.crypto && window.crypto.randomUUID
        ? "smartai-" + window.crypto.randomUUID()
        : "smartai-" + Date.now() + "-" + Math.random().toString(36).slice(2);
      localStorage.setItem("smartai_library_visitor_id", visitorIdMemory);
    }
  } catch (error) {
    visitorIdMemory = "smartai-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  }

  return visitorIdMemory;
}

async function libraryApi(path, options) {
  var settings = options || {};
  var headers = Object.assign({
    "Content-Type": "application/json",
    "X-Library-Visitor": getVisitorId()
  }, settings.headers || {});
  var response = await fetch(path, Object.assign({}, settings, {
    headers: headers,
    credentials: "same-origin"
  }));
  var result = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    var error = new Error(result.error || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function showInlineNotice(container, message, type) {
  if (!container) return;
  var notice = createEl("p", "inline-notice " + (type || "info"), message);
  notice.setAttribute("role", type === "error" ? "alert" : "status");
  var existing = container.querySelector(".inline-notice");
  if (existing) existing.remove();
  container.insertBefore(notice, container.firstChild);
}

async function getDatabaseBooks() {
  var response = await libraryApi("/api/books");
  return response.books || [];
}


async function searchBookCatalogue(query, field) {
  var cleanQuery = String(query || "").trim();
  if (!cleanQuery) return { books: [], source: "empty" };

  var localBooks = (window.books || []).filter(function (book) {
    var title = String(book.title || "").toLowerCase();
    var author = String(book.author || "").toLowerCase();
    var category = String(book.category || "").toLowerCase();
    var value = cleanQuery.toLowerCase();
    if (field === "title") return title.indexOf(value) !== -1;
    if (field === "author") return author.indexOf(value) !== -1;
    return title.indexOf(value) !== -1 || author.indexOf(value) !== -1 || category.indexOf(value) !== -1;
  });

  try {
    var queryString = new URLSearchParams({ q: cleanQuery, field: field || "all" });
    var response = await libraryApi("/api/catalogue-search?" + queryString.toString());
    var combined = localBooks.concat(response.books || []);
    var seen = {};
    var unique = combined.filter(function (book) {
      var key = (String(book.title || "").toLowerCase() + "|" + String(book.author || "").toLowerCase());
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
    return { books: unique, source: response.source || "open-library" };
  } catch (error) {
    return { books: localBooks, source: "local-only", error: error.message };
  }
}

function readLocalShelf() {
  try {
    var saved = JSON.parse(localStorage.getItem("smartai_library_shelf") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function writeLocalShelf(items) {
  try {
    localStorage.setItem("smartai_library_shelf", JSON.stringify(items));
  } catch (error) {
    console.warn("The browser could not save the local reading shelf.", error);
  }
}

function getShelfSyncStatus() {
  return shelfDatabaseAvailable;
}

function findBookById(bookId) {
  var catalogue = window.books || [];
  return catalogue.find(function (book) { return String(book.id) === String(bookId); }) || null;
}

function saveBookLocally(bookId, suppliedBook) {
  var book = suppliedBook || findBookById(bookId);
  if (!book) return readLocalShelf();

  var items = readLocalShelf();
  var exists = items.some(function (item) { return String(item.book.id) === String(bookId); });
  if (!exists) {
    items.unshift({
      book: book,
      progress: 0,
      status: "want-to-read",
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    writeLocalShelf(items);
  }
  return items;
}

async function loadMyShelfItems() {
  var localItems = readLocalShelf();
  shelfDatabaseAvailable = false;

  try {
    var response = await libraryApi("/api/shelf");
    var remoteItems = response.items || [];
    var remoteIds = remoteItems.map(function (item) { return String(item.book.id); });


    for (var i = 0; i < localItems.length; i++) {
      var localId = String(localItems[i].book.id);
      if (remoteIds.indexOf(localId) === -1) {
        try {
          var added = await libraryApi("/api/shelf", {
            method: "POST",
            body: JSON.stringify({ bookId: localId, book: localItems[i].book })
          });
          remoteItems = added.items || remoteItems;
          remoteIds.push(localId);
        } catch (syncError) {
          remoteItems.push(localItems[i]);
        }
      }
    }

    shelfDatabaseAvailable = true;
    writeLocalShelf(remoteItems);
    return remoteItems;
  } catch (error) {
    return localItems;
  }
}

async function addBookToMyShelf(bookId, suppliedBook, alreadySavedValue) {
  var book = suppliedBook || findBookById(bookId);
  var alreadySaved = typeof alreadySavedValue === "boolean"
    ? alreadySavedValue
    : readLocalShelf().some(function (item) { return String(item.book.id) === String(bookId); });
  var localItems = saveBookLocally(bookId, book);

  try {
    var response = await libraryApi("/api/shelf", {
      method: "POST",
      body: JSON.stringify({ bookId: String(bookId), book: book })
    });
    shelfDatabaseAvailable = true;
    writeLocalShelf(response.items || localItems);
    return { items: response.items || localItems, synced: true, alreadySaved: alreadySaved };
  } catch (error) {
    shelfDatabaseAvailable = false;
    return { items: localItems, synced: false, alreadySaved: alreadySaved };
  }
}

async function updateMyShelfProgress(bookId, progress) {
  var items = readLocalShelf();
  items.forEach(function (item) {
    if (String(item.book.id) === String(bookId)) {
      item.progress = Number(progress);
      item.status = progress === 100 ? "completed" : progress > 0 ? "reading" : "want-to-read";
      item.updatedAt = new Date().toISOString();
    }
  });
  writeLocalShelf(items);

  try {
    var response = await libraryApi("/api/shelf", {
      method: "PATCH",
      body: JSON.stringify({ bookId: String(bookId), progress: Number(progress) })
    });
    shelfDatabaseAvailable = true;
    writeLocalShelf(response.items || items);
    return { items: response.items || items, synced: true };
  } catch (error) {
    shelfDatabaseAvailable = false;
    return { items: items, synced: false };
  }
}

async function removeMyShelfBook(bookId) {
  var items = readLocalShelf().filter(function (item) {
    return String(item.book.id) !== String(bookId);
  });
  writeLocalShelf(items);

  try {
    var response = await libraryApi("/api/shelf", {
      method: "DELETE",
      body: JSON.stringify({ bookId: String(bookId) })
    });
    shelfDatabaseAvailable = true;
    writeLocalShelf(response.items || items);
    return { items: response.items || items, synced: true };
  } catch (error) {
    shelfDatabaseAvailable = false;
    return { items: items, synced: false };
  }
}

function createEl(tag, className, text) {
  var element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createLink(url, className, text) {
  var link = createEl("a", className, text);
  link.href = url;
  return link;
}

function pageUrl(page, section) {
  var url = page === "index" ? getRoot() + "index.html" : getRoot() + "pages/html/" + page + ".html";
  return section ? url + "#" + section : url;
}

function createBookCover(book) {
  var cover = createEl("div", "book-cover");

  if (book.cover) {
    cover.classList.add("book-cover-image");
    var image = createEl("img", "book-photo");
    image.src = getRoot() + "assets/cover-placeholder.svg";
    image.dataset.src = /^https?:\/\//i.test(book.cover) ? book.cover : getRoot() + book.cover;
    image.alt = book.title + " book cover";
    image.loading = "lazy";
    image.decoding = "async";
    image.setAttribute("fetchpriority", "low");
    cover.appendChild(image);
  } else {
    cover.classList.add("book-cover-text");
    cover.appendChild(createEl("span", "cover-category", book.category));
    cover.appendChild(createEl("strong", "cover-title", book.title));
    cover.appendChild(createEl("small", "cover-author", book.author));
  }

  return cover;
}

var navigation = [
  { page: "index", label: "Home" },
  { page: "discover", label: "Discover Books" },
  { page: "shelf", label: "My Shelf" },
  { page: "study-hub", label: "Study Hub" },
  { page: "study-hub", section: "dictionary", label: "Dictionary" },
  { page: "forms", label: "Forms" }
];

function buildNavbar() {
  var header = createEl("header", "site-header");
  var wrap = createEl("div", "nav-wrap");
  var brand = createLink(pageUrl("index"), "brand", "");
  var logo = createEl("img", "brand-logo");
  logo.src = getRoot() + "assets/smartai-logo.svg";
  logo.alt = "";
  logo.width = 42;
  logo.height = 42;
  brand.appendChild(logo);
  brand.appendChild(createEl("span", "brand-name", "SmartAI Library"));
  wrap.appendChild(brand);

  var toggle = createEl("button", "menu-toggle", "Menu");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Toggle navigation");
  wrap.appendChild(toggle);

  var nav = createEl("nav", "nav-links");
  navigation.forEach(function (item) {
    var link = createLink(pageUrl(item.page, item.section), "nav-link", item.label);
    if (document.body.dataset.page === item.page && (!item.section || window.location.hash === "#" + item.section)) link.classList.add("active");
    nav.appendChild(link);
  });
  var account = createLink(pageUrl("login"), "nav-account", "Member Login");
  if (document.body.dataset.page === "login") account.classList.add("active");
  account.id = "nav-account-link";
  nav.appendChild(account);


  libraryApi("/api/auth").then(function (result) {
    if (!result.authenticated || !result.user) return;
    account.textContent = result.user.name + " · Log out";
    account.href = "#logout";
    account.addEventListener("click", function (event) {
      event.preventDefault();
      libraryApi("/api/auth", { method: "POST", body: JSON.stringify({ action: "logout" }) })
        .then(function () { window.location.href = pageUrl("index"); })
        .catch(function () { window.location.reload(); });
    });
  }).catch(function () {  });
  wrap.appendChild(nav);
  header.appendChild(wrap);

  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", function (event) {
    if (event.target.classList.contains("nav-link") || event.target.classList.contains("nav-account")) {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  return header;
}

function buildFooter() {
  var footer = createEl("footer", "site-footer");
  var wrap = createEl("div", "footer-wrap");
  var brand = createEl("div", "footer-about");
  var brandLine = createEl("div", "footer-brand-row");
  var footerLogo = createEl("img", "footer-logo");
  footerLogo.src = getRoot() + "assets/smartai-logo.svg";
  footerLogo.alt = "";
  footerLogo.width = 42;
  footerLogo.height = 42;
  brandLine.appendChild(footerLogo);
  brandLine.appendChild(createEl("h2", "footer-title", "SmartAI Library"));
  brand.appendChild(brandLine);
  brand.appendChild(createEl("p", "", "A practical place to find your next read, keep track of books, and support your learning."));
  wrap.appendChild(brand);

  var columns = [
    { title: "Library", links: [{ label: "Browse books", page: "discover" }, { label: "My shelf", page: "shelf" }] },
    { title: "Learning", links: [{ label: "Study hub", page: "study-hub" }, { label: "Dictionary", page: "study-hub", section: "dictionary" }, { label: "Member forms", page: "forms" }] },
    { title: "Account", links: [{ label: "Login / Sign up", page: "login" }] }
  ];

  columns.forEach(function (column) {
    var section = createEl("div", "footer-column");
    section.appendChild(createEl("h3", "", column.title));
    column.links.forEach(function (item) {
      section.appendChild(createLink(pageUrl(item.page, item.section), "footer-link", item.label));
    });
    wrap.appendChild(section);
  });

  footer.appendChild(wrap);
  var bottom = createEl("div", "footer-bottom", "© 2026 SmartAI Library · Made for curious minds");
  footer.appendChild(bottom);
  return footer;
}

var bookImageObserver = null;
var observedBookImages = new WeakSet();

function loadDeferredImage(image) {
  var imageUrl = image.dataset.src;
  if (!imageUrl) return;

  image.classList.add("image-loading");
  image.onload = function () {
    image.classList.remove("image-loading");
    image.classList.add("image-loaded");
  };
  image.onerror = function () {
    image.classList.remove("image-loading");
    image.classList.add("image-failed");
    image.alt = image.alt || "Book cover unavailable";
  };
  image.src = imageUrl;
  image.removeAttribute("data-src");
}

function lazyLoadImages(scope) {
  var container = scope || document;
  var images = container.querySelectorAll("img[data-src]");

  if ("IntersectionObserver" in window) {
    if (!bookImageObserver) {
      bookImageObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            observer.unobserve(entry.target);
            loadDeferredImage(entry.target);
          }
        });
      }, {
        root: null,
        rootMargin: "0px",
        threshold: 0.01
      });
    }

    images.forEach(function (image) {
      if (observedBookImages.has(image)) return;
      observedBookImages.add(image);
      bookImageObserver.observe(image);
    });
    return;
  }


  images.forEach(function (image) {
    image.loading = "lazy";
    loadDeferredImage(image);
  });
}

document.addEventListener("DOMContentLoaded", function () {
  document.body.insertBefore(buildNavbar(), document.body.firstChild);
  document.body.appendChild(buildFooter());
  lazyLoadImages();

  if ("MutationObserver" in window) {
    var imageMutationObserver = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        mutation.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          if (node.matches && node.matches("img[data-src]")) lazyLoadImages(node.parentNode || document);
          else if (node.querySelectorAll) lazyLoadImages(node);
        });
      });
    });
    imageMutationObserver.observe(document.body, { childList: true, subtree: true });
  }
});
