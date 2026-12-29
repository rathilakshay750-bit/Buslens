
const modal = document.getElementById("blOperatorModal");

if (modal) {
  const panel = modal.querySelector(".op-panel");
  const content = document.getElementById("blOpContent");
  const message = document.getElementById("blOpMessage");

  if (panel && content && !document.getElementById("blOpDemoButton")) {
    const demoButton = document.createElement("button");
    demoButton.id = "blOpDemoButton";
    demoButton.type = "button";
    demoButton.textContent = "Preview demo dashboard";
    demoButton.style.cssText =
      "background:#173f68;color:white;font-weight:800;margin:12px 0;";

    const note = panel.querySelector(".op-note");
    note?.insertAdjacentElement("afterend", demoButton);

    demoButton.addEventListener("click", () => {
      message.textContent =
        "DEMO PREVIEW — sample information only. Nothing is saved.";

      content.replaceChildren();

      const heading = document.createElement("h3");
      heading.textContent = "Demo Travels Dashboard";
      content.appendChild(heading);

      const status = document.createElement("div");
      status.className = "op-note";
      status.textContent =
        "SAMPLE DASHBOARD · NOT A REAL OPERATOR ACCOUNT · NOT BOOKABLE";
      content.appendChild(status);

      const routeCard = document.createElement("section");
      routeCard.className = "op-card";

      const routeTitle = document.createElement("h3");
      routeTitle.textContent = "Sample route";
      routeCard.appendChild(routeTitle);

      const routeText = document.createElement("p");
      routeText.textContent = "Delhi → Jaipur";
      routeCard.appendChild(routeText);

      const routeStatus = document.createElement("p");
      routeStatus.textContent = "Demo route · Not submitted";
      routeCard.appendChild(routeStatus);

      content.appendChild(routeCard);

      const tripCard = document.createElement("section");
      tripCard.className = "op-card";

      const tripTitle = document.createElement("h3");
      tripTitle.textContent = "Sample bus trip";
      tripCard.appendChild(tripTitle);

      const details = [
        "Bus type: AC Sleeper",
        "Seat category: Sleeper",
        "Sample fare: ₹650",
        "Sample seats: 24",
        "Departure: Example date, 8:00 AM",
        "Arrival: Example date, 1:00 PM"
      ];

      details.forEach(detail => {
        const line = document.createElement("p");
        line.textContent = detail;
        tripCard.appendChild(line);
      });

      const warning = document.createElement("p");
      warning.textContent =
        "DEMO ONLY · NOT LIVE VERIFIED · NOT BOOKABLE";
      warning.style.fontWeight = "800";
      tripCard.appendChild(warning);

      content.appendChild(tripCard);

      const exitButton = document.createElement("button");
      exitButton.type = "button";
      exitButton.textContent = "Back to account portal";
      exitButton.className = "primary";
      exitButton.addEventListener("click", () => {
        document.getElementById("blOperatorButton")?.click();
      });

      content.appendChild(exitButton);
    });
  }
}

console.log("BusLens Operator Demo Preview loaded.");
