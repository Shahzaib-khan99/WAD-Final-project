document.addEventListener("DOMContentLoaded", function () {

    var form = document.getElementById("membershipForm");
    var fullName = document.getElementById("fullName");
    var email = document.getElementById("email");
    var phone = document.getElementById("phone");
    var age = document.getElementById("age");
    var plan = document.getElementById("plan");
    var terms = document.getElementById("terms");

    var nameRegex = /^[A-Za-z]+(?: [A-Za-z]+)+$/;
    var emailRegex = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
    var phoneRegex = /^03\d{2}-\d{7}$/;

    function setError(element, messageId, message) {
        element.classList.remove("input-ok");
        element.classList.add("input-error");
        document.getElementById(messageId).textContent = message;
    }

    function setOk(element, messageId) {
        element.classList.remove("input-error");
        element.classList.add("input-ok");
        document.getElementById(messageId).textContent = "";
    }

    function validateName() {
        var value = fullName.value.trim();

        if (value === "") {
            setError(fullName, "fullName-error", "Full name is required.");
            return false;
        }

        if (!nameRegex.test(value)) {
            setError(fullName, "fullName-error", "Enter first and last name using letters only.");
            return false;
        }

        setOk(fullName, "fullName-error");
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

    function validatePhone() {
        var value = phone.value.trim();

        if (value === "") {
            setError(phone, "phone-error", "Mobile number is required.");
            return false;
        }

        if (!phoneRegex.test(value)) {
            setError(phone, "phone-error", "Use the format 0300-1234567.");
            return false;
        }

        setOk(phone, "phone-error");
        return true;
    }

    function validateAge() {
        var value = age.value.trim();

        if (value === "") {
            setError(age, "age-error", "Age is required.");
            return false;
        }

        var number = Number(value);

        if (isNaN(number) || number < 10 || number > 100 || number % 1 !== 0) {
            setError(age, "age-error", "Age must be a whole number between 10 and 100.");
            return false;
        }

        setOk(age, "age-error");
        return true;
    }

    function validatePlan() {
        if (plan.value === "") {
            setError(plan, "plan-error", "Please select a membership plan.");
            return false;
        }

        setOk(plan, "plan-error");
        return true;
    }

    function validateFormat() {
        var group = document.getElementById("format-group");
        var chosen = document.querySelector('input[name="format"]:checked');

        if (chosen === null) {
            group.classList.add("group-error");
            document.getElementById("format-error").textContent = "Select one preferred format.";
            return false;
        }

        group.classList.remove("group-error");
        document.getElementById("format-error").textContent = "";
        return true;
    }

    function validateInterests() {
        var group = document.getElementById("interests-group");
        var checked = document.querySelectorAll('input[name="interests"]:checked');

        if (checked.length === 0) {
            group.classList.add("group-error");
            document.getElementById("interests-error").textContent = "Choose at least one interest.";
            return false;
        }

        group.classList.remove("group-error");
        document.getElementById("interests-error").textContent = "";
        return true;
    }

    function validateTerms() {
        if (!terms.checked) {
            document.getElementById("terms-error").textContent = "You must accept the library rules.";
            return false;
        }

        document.getElementById("terms-error").textContent = "";
        return true;
    }

    var textFields = [
        { input: fullName, validate: validateName },
        { input: email, validate: validateEmail },
        { input: phone, validate: validatePhone },
        { input: age, validate: validateAge }
    ];

    textFields.forEach(function (field) {
        field.input.addEventListener("focus", function () {
            field.input.classList.add("focused");
        });

        field.input.addEventListener("blur", function () {
            field.input.classList.remove("focused");
            field.validate();
        });
    });

    plan.addEventListener("focus", function () {
        plan.classList.add("focused");
    });

    plan.addEventListener("blur", function () {
        plan.classList.remove("focused");
    });

    plan.addEventListener("change", validatePlan);

    document.getElementById("format-group").addEventListener("change", validateFormat);
    document.getElementById("interests-group").addEventListener("change", validateInterests);
    terms.addEventListener("change", validateTerms);

    form.addEventListener("submit", function (e) {
        e.preventDefault();

        var results = [
            validateName(),
            validateEmail(),
            validatePhone(),
            validateAge(),
            validatePlan(),
            validateFormat(),
            validateInterests(),
            validateTerms()
        ];

        var allValid = results.every(function (r) {
            return r === true;
        });

        if (!allValid) {
            alert("Please fix the highlighted errors before submitting.");
            return;
        }

        var submitButton = form.querySelector("button[type='submit']");
        submitButton.disabled = true;
        submitFormToLibrary("membership", form).then(function () {
            alert("Welcome, " + fullName.value.trim() + "! Your membership details have been saved.");
            form.reset();
            document.querySelectorAll(".input-ok").forEach(function (el) { el.classList.remove("input-ok"); });
        }).catch(function (error) {
            alert(error.message);
        }).finally(function () { submitButton.disabled = false; });
    });

});