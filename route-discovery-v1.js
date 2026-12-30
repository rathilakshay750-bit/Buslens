
import {
  getRoutes,
  getOperators
} from "./backend.js?v=13";

const style = document.createElement("style");

style.textContent = `
#routeDiscovery {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 24px;
}
#routeDiscovery .rd-tools {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin: 18px 0;
}
#routeDiscovery input {
  flex: 1;
  min-width: 180px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 11px;
  background: var(--surface2);
  color: var(--text);
}
#routeDiscovery .rd-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit,minmax(220px,1fr));
  gap: 13px;
}
#routeDiscovery .rd-card {
  background: var(--surface2);
  border: 1px solid var(--line);
  border-radius: 15px;
  padding: 17px;
  min-width: 0;
}
#routeDiscovery .rd-card h3 {
  margin: 0 0 8px;
  font-size: 16px;
}
#routeDiscovery .rd-card p {
  margin: 5px 0;
  color: var(--muted);
  font-size: 12px;
}
#routeDiscovery .rd-status {
  display: inline-block;
  margin-top: 10px;
  padding: 5px 9px;
  border-radius: 20px;
  background: var(--surface);
  color: var(--muted);
  font-size: 10px;
  font-weight: 850;
}
#routeDiscovery .rd-empty {
  color: var(--muted);
  padding: 20px;
  text-align: center;
  border: 1px dashed var(--line);
  border-radius: 14px;
}
#routeDiscovery .rd-heading {
  margin: 27px 0 12px;
  font-size: 19px;
}
#routeDiscovery .rd-note {
  color: var(--muted);
  font-size: 12px;
}
`;

document.head.appendChild(style);

const section = document.createElement("section");
section.id = "routeDiscovery";
section.className = "container";

section.innerHTML = `
  <div class="sectionhead">
    <div>
      <h2>Route & Operator Discovery</h2>
      <p>Explore route records and operator information.</p>
    </div>
    <span class="pill">DISCOVERY V1</span>
  </div>

  <p class="rd-note">
    Directory information is not a confirmation of bus schedules,
    fares, seats or booking availability.
  </p>

  <div class="rd-tools">
    <input
      id="rdSearch"
      type="search"
      placeholder="Search cities or operators..."
      aria-label="Search routes and operators"
    >
    <button class="primary" id="rdRefresh" type="button">
      Refresh
    </button>
  </div>

  <h3 class="rd-heading">Available route records</h3>
  <div class="rd-grid" id="rdRoutes">
    <div class="rd-empty">Loading route records...</div>
  </div>

  <h3 class="rd-heading">Operator directory</h3>
  <div class="rd-grid" id="rdOperators">
    <div class="rd-empty">Loading operator records...</div>
  </div>

  <p class="rd-note" id="rdUpdated"></p>
`;

const features = document.querySelector("#features");

if (features) {
  features.before(section);
} else {
  document.querySelector("main")?.append(section);
}

const routeBox = document.querySelector("#rdRoutes");
const operatorBox = document.querySelector("#rdOperators");
const searchInput = document.querySelector("#rdSearch");
const refreshButton = document.querySelector("#rdRefresh");
const updatedLabel = document.querySelector("#rdUpdated");

let routes = [];
let operators = [];

function makeCard(title, description, status) {
  const card = document.createElement("article");
  card.className = "rd-card";

  const heading = document.createElement("h3");
  heading.textContent = title;

  const detail = document.createElement("p");
  detail.textContent = description;

  const badge = document.createElement("span");
  badge.className = "rd-status";
  badge.textContent = status;

  card.append(heading, detail, badge);
  return card;
}

function showEmpty(box, message) {
  box.replaceChildren();

  const empty = document.createElement("div");
  empty.className = "rd-empty";
  empty.textContent = message;

  box.append(empty);
}

function render() {
  const query = searchInput.value.trim().toLowerCase();

  const matchingRoutes = routes.filter(route => {
    const text = `${route.source || ""} ${route.destination || ""}`;
    return text.toLowerCase().includes(query);
  });

  const matchingOperators = operators.filter(operator =>
    String(operator.name || "")
      .toLowerCase()
      .includes(query)
  );

  routeBox.replaceChildren();

  if (!matchingRoutes.length) {
    showEmpty(routeBox, "No matching route records found.");
  } else {
    matchingRoutes.forEach(route => {
      routeBox.append(
        makeCard(
          `${route.source || "Unknown"} → ${route.destination || "Unknown"}`,
          "Route record only. No timetable or live bus availability is confirmed.",
          "NOT A VERIFIED SCHEDULE"
        )
      );
    });
  }

  operatorBox.replaceChildren();

  if (!matchingOperators.length) {
    showEmpty(operatorBox, "No matching operator records found.");
  } else {
    matchingOperators.forEach(operator => {
      const status = String(
        operator.verification_status || ""
      ).toLowerCase();

      let label = "VERIFICATION STATUS UNKNOWN";

      if (status === "approved") {
        label = "BUSLENS APPROVED";
      } else if (status === "pending") {
        label = "PENDING REVIEW";
      } else if (status === "rejected") {
        label = "NOT APPROVED";
      }

      operatorBox.append(
        makeCard(
          operator.name || "Unnamed operator",
          "Operator directory record. This does not confirm active services.",
          label
        )
      );
    });
  }

  updatedLabel.textContent =
    `Showing ${matchingRoutes.length} route record(s) and ` +
    `${matchingOperators.length} operator record(s).`;
}

async function loadDirectory() {
  refreshButton.disabled = true;
  refreshButton.textContent = "Loading...";

  showEmpty(routeBox, "Loading route records...");
  showEmpty(operatorBox, "Loading operator records...");

  try {
    const results = await Promise.allSettled([
      getRoutes(),
      getOperators()
    ]);

    if (results[0].status === "fulfilled") {
      routes = Array.isArray(results[0].value)
        ? results[0].value
        : [];
    } else {
      routes = [];
      console.error("Route directory error:", results[0].reason);
    }

    if (results[1].status === "fulfilled") {
      operators = Array.isArray(results[1].value)
        ? results[1].value
        : [];
    } else {
      operators = [];
      console.error("Operator directory error:", results[1].reason);
    }

    render();

    updatedLabel.textContent +=
      " Directory refreshed from the BusLens database.";
  } catch (error) {
    console.error("BusLens directory error:", error);

    showEmpty(routeBox, "Could not load route records.");
    showEmpty(operatorBox, "Could not load operator records.");
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh";
  }
}

searchInput.addEventListener("input", render);
refreshButton.addEventListener("click", loadDirectory);

loadDirectory();
