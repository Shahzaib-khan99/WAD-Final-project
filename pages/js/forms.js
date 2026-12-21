var formProjects = [
  { member: "028 · Shahzaib", title: "Library membership", file: "028_Shahzaib.html", description: "Checks contact details, age, membership plan, reading format, interests and agreement to library rules." },
  { member: "063 · Fahim", title: "Book request", file: "063_Fahim.html", description: "Checks student ID, email, ISBN, number of copies, category and request urgency." },
  { member: "056 · Maisam", title: "Book review", file: "056_Maisam.html", description: "Checks username, email, selected book, rating, recommendation and review length." }
];

document.addEventListener("DOMContentLoaded", function () {
  var grid = document.getElementById("forms-grid");
  formProjects.forEach(function (project) {
    var card = createEl("article", "form-card");
    card.appendChild(createEl("span", "member", project.member));
    card.appendChild(createEl("h2", "", project.title));
    card.appendChild(createEl("p", "", project.description));
    card.appendChild(createLink(getRoot() + "formValidation/" + project.file, "btn", "Open form →"));
    grid.appendChild(card);
  });
});
