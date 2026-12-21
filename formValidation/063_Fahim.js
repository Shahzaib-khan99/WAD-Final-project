

document.addEventListener("DOMContentLoaded", function () {

  var form = document.getElementById("requestForm");
  var studentName = document.getElementById("studentName");
  var studentId = document.getElementById("studentId");
  var email = document.getElementById("email");
  var bookTitle = document.getElementById("bookTitle");
  var isbn = document.getElementById("isbn");
  var copies = document.getElementById("copies");
  var category = document.getElementById("category");

  
  var idRegex = /^[A-Z]{3}-\d{4}$/;
  var emailRegex = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
  var isbnRegex = /^(\d{9}[\dX]|\d{13})$/;

  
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

  
  function validateStudentName() {
    var value = studentName.value.trim();
    if (value === "") {
      setError(studentName, "studentName-error", "Your name is required.");
      return false;
    }
    if (value.length < 3) {
      setError(studentName, "studentName-error", "Name must be at least 3 characters.");
      return false;
    }
    setOk(studentName, "studentName-error");
    return true;
  }

  function validateStudentId() {
    var value = studentId.value.trim();
    if (value === "") {
      setError(studentId, "studentId-error", "Student ID is required.");
      return false;
    }
    if (!idRegex.test(value)) {
      setError(studentId, "studentId-error", "Use three capital letters, a dash and four digits (BSE-1234).");
      return false;
    }
    setOk(studentId, "studentId-error");
    return true;
  }

  function validateEmail() {
    var value = email.value.trim();
    if (value === "") {
      setError(email, "email-error", "Email is required.");
      return false;
    }
    if (!emailRegex.test(value)) {
      setError(email, "email-error", "Enter a valid email address.");
      return false;
    }
    setOk(email, "email-error");
    return true;
  }

  function validateBookTitle() {
    if (bookTitle.value.trim() === "") {
      setError(bookTitle, "bookTitle-error", "Book title is required.");
      return false;
    }
    setOk(bookTitle, "bookTitle-error");
    return true;
  }

  function validateIsbn() {
    
    var cleaned = isbn.value.replace(/[-\s]/g, "").toUpperCase();
    if (cleaned === "") {
      setError(isbn, "isbn-error", "ISBN is required.");
      return false;
    }
    if (!isbnRegex.test(cleaned)) {
      setError(isbn, "isbn-error", "ISBN must be 10 or 13 digits.");
      return false;
    }
    setOk(isbn, "isbn-error");
    return true;
  }

  function validateCopies() {
    var value = copies.value.trim();
    if (value === "") {
      setError(copies, "copies-error", "Number of copies is required.");
      return false;
    }
    var number = Number(value);
    if (isNaN(number) || number < 1 || number > 5 || number % 1 !== 0) {
      setError(copies, "copies-error", "Enter a whole number from 1 to 5.");
      return false;
    }
    setOk(copies, "copies-error");
    return true;
  }

  function validateCategory() {
    if (category.value === "") {
      setError(category, "category-error", "Please choose a category.");
      return false;
    }
    setOk(category, "category-error");
    return true;
  }

  function validateUrgency() {
    var group = document.getElementById("urgency-group");
    var chosen = document.querySelector('input[name="urgency"]:checked');
    if (chosen === null) {
      group.classList.add("group-error");
      document.getElementById("urgency-error").textContent = "Select an urgency level.";
      return false;
    }
    group.classList.remove("group-error");
    document.getElementById("urgency-error").textContent = "";
    return true;
  }

  
  var fields = [
    { input: studentName, validate: validateStudentName },
    { input: studentId, validate: validateStudentId },
    { input: email, validate: validateEmail },
    { input: bookTitle, validate: validateBookTitle },
    { input: isbn, validate: validateIsbn },
    { input: copies, validate: validateCopies },
    { input: category, validate: validateCategory }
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

  
  studentId.addEventListener("change", function () {
    studentId.value = studentId.value.toUpperCase();
    validateStudentId();
  });

  category.addEventListener("change", validateCategory);
  document.getElementById("urgency-group").addEventListener("change", validateUrgency);

  
  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var results = [
      validateStudentName(),
      validateStudentId(),
      validateEmail(),
      validateBookTitle(),
      validateIsbn(),
      validateCopies(),
      validateCategory(),
      validateUrgency()
    ];

    if (results.includes(false)) {
      alert("Some fields are invalid. Please correct them and try again.");
      return;
    }

    var submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = true;
    submitFormToLibrary("request", form).then(function () {
      alert("Thank you! Your book request has been saved.");
      form.reset();
      document.querySelectorAll(".input-ok").forEach(function (el) { el.classList.remove("input-ok"); });
    }).catch(function (error) {
      alert(error.message);
    }).finally(function () { submitButton.disabled = false; });
  });
});
