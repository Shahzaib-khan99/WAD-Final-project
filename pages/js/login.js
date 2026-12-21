function formMessage(form, message, type) {
  showInlineNotice(form, message, type);
}

async function finishAccountFlow() {
  var params = new URLSearchParams(window.location.search);
  var pendingBookId = Number(params.get("bookId"));
  if (Number.isInteger(pendingBookId) && pendingBookId > 0) {
    await libraryApi("/api/shelf", {
      method: "POST",
      body: JSON.stringify({ bookId: pendingBookId })
    });
  }
  window.location.href = "shelf.html";
}

async function submitAccountForm(form, action) {
  var submit = form.querySelector("button[type='submit']");
  var originalText = submit.textContent;
  submit.disabled = true;
  submit.textContent = action === "login" ? "Signing in…" : "Creating account…";

  try {
    var values = {};
    new FormData(form).forEach(function (value, key) { values[key] = value; });
    var result = await libraryApi("/api/auth", {
      method: "POST",
      body: JSON.stringify({
        action: action,
        name: values.name,
        email: values.email,
        password: values.password
      })
    });
    formMessage(form, result.message || "Account request completed.", "success");
    try {
      await finishAccountFlow();
    } catch (error) {
      formMessage(form, "Your account is active, but the selected book could not be added: " + error.message, "error");
    }
  } catch (error) {
    formMessage(form, error.message, "error");
  } finally {
    submit.disabled = false;
    submit.textContent = originalText;
  }
}

document.addEventListener("DOMContentLoaded", function () {
  var loginForm = document.getElementById("login-form");
  var signupForm = document.getElementById("signup-form");

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!loginForm.reportValidity()) return;
    submitAccountForm(loginForm, "login");
  });

  signupForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!signupForm.reportValidity()) return;
    var password = document.getElementById("signup-pass").value;
    var confirm = document.getElementById("signup-confirm").value;
    if (password !== confirm) {
      formMessage(signupForm, "The passwords do not match. Please check them.", "error");
      document.getElementById("signup-confirm").focus();
      return;
    }
    submitAccountForm(signupForm, "register");
  });

  libraryApi("/api/auth").then(function (result) {
    if (result.authenticated) {
      var status = createEl("p", "inline-notice success", "You are already signed in as " + result.user.name + ". You can open your reading shelf.");
      document.querySelector(".auth-grid").insertBefore(status, document.querySelector(".auth-grid").firstChild);
    }
  }).catch(function () {  });
});
