

document.addEventListener("DOMContentLoaded", function () {

  var form = document.getElementById("reviewForm");
  var username = document.getElementById("username");
  var email = document.getElementById("email");
  var book = document.getElementById("book");
  var rating = document.getElementById("rating");
  var comment = document.getElementById("comment");
  var counter = document.getElementById("comment-count");

  
  var usernameRegex = /^[A-Za-z0-9_]{4,15}$/;
  var emailRegex = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

  
  function setError(element, id, message) {
    element.classList.remove("input-ok");
    element.classList.add("input-error");
    document.getElementById(id).textContent = message;
  }

  function setOk(element, id) {
    element.classList.remove("input-error");
    element.classList.add("input-ok");
    document.getElementById(id).textContent = "";
  }

  
  function validateUsername() {
    var value = username.value.trim();
    if (value === "") {
      setError(username, "username-error", "Username is required.");
      return false;
    }
    if (!usernameRegex.test(value)) {
      setError(username, "username-error", "Use 4-15 letters, digits or underscores (no spaces).");
      return false;
    }
    setOk(username, "username-error");
    return true;
  }

  function validateEmail() {
    var value = email.value.trim();
    if (value === "") {
      setError(email, "email-error", "Email is required.");
      return false;
    }
    if (!emailRegex.test(value)) {
      setError(email, "email-error", "Enter a valid email like name@example.com.");
      return false;
    }
    setOk(email, "email-error");
    return true;
  }

  function validateBook() {
    if (book.value === "") {
      setError(book, "book-error", "Please choose the book you are reviewing.");
      return false;
    }
    setOk(book, "book-error");
    return true;
  }

  function validateRating() {
    var value = rating.value.trim();
    if (value === "") {
      setError(rating, "rating-error", "Rating is required.");
      return false;
    }
    var number = Number(value);
    if (isNaN(number) || number < 1 || number > 5 || number % 1 !== 0) {
      setError(rating, "rating-error", "Rating must be a whole number from 1 to 5.");
      return false;
    }
    setOk(rating, "rating-error");
    return true;
  }

  function validateRecommend() {
    var group = document.getElementById("recommend-group");
    var chosen = document.querySelector('input[name="recommend"]:checked');
    if (chosen === null) {
      group.classList.add("group-error");
      document.getElementById("recommend-error").textContent = "Please choose an option.";
      return false;
    }
    group.classList.remove("group-error");
    document.getElementById("recommend-error").textContent = "";
    return true;
  }

  function validateComment() {
    var length = comment.value.trim().length;
    if (length === 0) {
      setError(comment, "comment-error", "Please write your review.");
      return false;
    }
    if (length < 20 || length > 200) {
      setError(comment, "comment-error", "Review must be 20 to 200 characters (now " + length + ").");
      return false;
    }
    setOk(comment, "comment-error");
    return true;
  }

  
  var fields = [
    { input: username, validate: validateUsername },
    { input: email, validate: validateEmail },
    { input: book, validate: validateBook },
    { input: rating, validate: validateRating },
    { input: comment, validate: validateComment }
  ];

  fields.forEach(function (field) {
    field.input.addEventListener("focus", function () {
      field.input.classList.add("focused");
    });
    field.input.addEventListener("blur", function () {
      field.input.classList.remove("focused");
      field.validate();
    });
  });

  book.addEventListener("change", validateBook);
  document.getElementById("recommend-group").addEventListener("change", validateRecommend);

  
  comment.addEventListener("input", function () {
    counter.textContent = comment.value.length + " / 200";
  });

  
  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var results = [
      validateUsername(),
      validateEmail(),
      validateBook(),
      validateRating(),
      validateRecommend(),
      validateComment()
    ];

    if (results.indexOf(false) !== -1) {
      alert("Your review has errors. Please check the red fields.");
      return;
    }

    var submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = true;
    submitFormToLibrary("review", form).then(function () {
      alert("Thanks " + username.value.trim() + "! Your review has been saved.");
      form.reset();
      counter.textContent = "0 / 200";
      document.querySelectorAll(".input-ok").forEach(function (el) { el.classList.remove("input-ok"); });
    }).catch(function (error) {
      alert(error.message);
    }).finally(function () { submitButton.disabled = false; });
  });
});
