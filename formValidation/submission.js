async function submitFormToLibrary(type, form) {
  var values = {};
  new FormData(form).forEach(function (value, key) {
    if (values[key] !== undefined) {
      if (!Array.isArray(values[key])) values[key] = [values[key]];
      values[key].push(value);
    } else {
      values[key] = value;
    }
  });


  if (type === "membership") {
    values.terms = Boolean(form.querySelector("#terms").checked);
    values.interests = Array.from(form.querySelectorAll('input[name="interests"]:checked')).map(function (input) { return input.value; });
    values.format = (form.querySelector('input[name="format"]:checked') || {}).value || "";
  }
  if (type === "request") {
    values.urgency = (form.querySelector('input[name="urgency"]:checked') || {}).value || "";
  }
  if (type === "review") {
    values.recommend = (form.querySelector('input[name="recommend"]:checked') || {}).value || "";
    values.spoilers = Boolean(form.querySelector("#spoilers").checked);
  }

  var response = await fetch("../api/forms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ type: type, values: values })
  });
  var result = await response.json().catch(function () { return {}; });
  if (!response.ok) throw new Error(result.error || "The form could not be saved. Check the database setup and try again.");
  return result;
}
