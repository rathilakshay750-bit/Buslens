import {
  searchBuses,
  testBackendConnection,
  saveJourney,
  getCurrentUser,
  validateInventorySearch
} from "./backend.js?v=11";
// ==========================================
// BUSLENS V6 - SEARCH CONTROLLER
// SEARCH + FILTER + SORT + RESULTS
// ==========================================

const $ = selector => document.querySelector(selector);

let allBuses = [];
let filteredBuses = [];
let searchInProgress = false;
let demoMode = false;

const form = $("#searchForm") || $("form");

const fromInput = $("#fromCity") || $("#from");
const toInput = $("#toCity") || $("#to");

const dateInput =
  $("#journeyDate") ||
  $("#travelDate") ||
  $("#date");

const resultsBox =
  $("#busResults") ||
  $("#results") ||
  $("#searchResults") ||
  $("#resultsContainer");

// ==========================================
// DEMO MODE SWITCH
// ==========================================

if (form) {
  const demoToggle = document.createElement("label");

  demoToggle.id = "blDemoToggle";
  demoToggle.style.display = "block";
  demoToggle.style.margin = "15px 0";
  demoToggle.style.padding = "12px";
  demoToggle.style.borderRadius = "10px";
  demoToggle.style.background = "#fff3cd";
  demoToggle.style.color = "#856404";
  demoToggle.style.fontWeight = "600";
  demoToggle.style.cursor = "pointer";

  demoToggle.innerHTML = `
    <input type="checkbox" id="blDemoMode" style="margin-right:8px">
    Demo Mode — show sample buses only (NOT BOOKABLE)
  `;

  form.insertAdjacentElement("afterend", demoToggle);

  demoToggle.querySelector("input").addEventListener("change", event => {
    demoMode = event.target.checked;

    // Re-run the current search when the mode changes.
    if (
      fromInput?.value?.trim() &&
      toInput?.value?.trim() &&
      dateInput?.value
    ) {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    }
  });
}

// ==========================================
// STYLES
// ==========================================

const style = document.createElement("style");

style.textContent = `
.buslens-filter-panel {
  background: var(--card, #fff);
  color: var(--text, #172033);
  border: 1px solid #dce3ee;
  border-radius: 18px;
  padding: 18px;
  margin: 18px 0;
  box-shadow: 0 8px 28px rgba(20,40,80,.07);
}

.buslens-filter-panel h3 {
  margin: 0 0 14px;
  font-size: 20px;
}

.buslens-filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit,minmax(140px,1fr));
  gap: 14px;
}

.buslens-filter-panel label {
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
}

.buslens-filter-panel input,
.buslens-filter-panel select {
  width: 100%;
  box-sizing: border-box;
  padding: 11px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #172033;
}

.buslens-filter-panel .bl-check {
  flex-direction: row;
  align-items: center;
}

.buslens-filter-panel .bl-check input {
  width: auto;
}

.bl-filter-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 16px;
}

.bl-filter-actions button {
  padding: 11px 18px;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-weight: 700;
}

.bl-apply {
  background: #164ee8;
  color: white;
}

.bl-clear {
  background: #e8edf5;
  color: #172033;
}

.bl-filter-count {
  color: #64748b;
  margin: 12px 0;
  font-size: 13px;
}

.bl-bus-card {
  background: var(--card, #fff);
  color: var(--text, #172033);
  border: 1px solid #e0e6ef;
  border-radius: 16px;
  padding: 18px;
  margin: 14px 0;
  box-shadow: 0 5px 20px rgba(20,40,80,.05);
}

.bl-bus-card h3 {
  margin-top: 0;
}

.bl-bus-price {
  font-size: 23px;
  font-weight: 800;
  color: #1555db;
}

.bl-bus-meta {
  color: #64748b;
  font-size: 13px;
}

.bl-demo-warning {
  color: #92400e;
  background: #fff3cd;
  border: 1px solid #f2d28b;
  border-radius: 9px;
  padding: 9px 11px;
  font-size: 12px;
  font-weight: 800;
  margin-top: 10px;
}

.bl-save-journey {
  margin-top: 12px;
  padding: 10px 14px;
  border: 0;
  border-radius: 9px;
  background: #164ee8;
  color: white;
  font-weight: 700;
  cursor: pointer;
}

.bl-save-journey:disabled {
  opacity: .65;
  cursor: not-allowed;
}

.bl-empty {
  padding: 24px;
  text-align: center;
  border-radius: 16px;
  background: var(--card, #fff);
  border: 1px solid #e0e6ef;
}

.bl-search-loading {
  text-align: center;
  padding: 25px;
  font-weight: 600;
}

@media(max-width:480px) {
  .buslens-filter-panel { padding: 14px; }
  .bl-bus-card { padding: 14px; }
}
`;

document.head.appendChild(style);

// ==========================================
// HELPERS
// ==========================================

function getValue(bus, names, fallback = "") {
  for (const name of names) {
    if (bus[name] !== undefined && bus[name] !== null) {
      return bus[name];
    }
  }
  return fallback;
}

function getFare(bus) {
  return Number(
    getValue(bus, ["fare", "price", "ticket_price"], 0)
  ) || 0;
}

function getBusType(bus) {
  return String(
    getValue(bus, ["bus_type", "busType", "type"], "")
  ).toLowerCase();
}

function isAC(bus) {
  const value = getValue(
    bus,
    ["is_ac", "ac", "air_conditioned"],
    null
  );

  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;

  return /\bac\b|air.?condition/i.test(getBusType(bus));
}

function isSleeper(bus) {
  const type = getBusType(bus);

  return /sleeper/i.test(type) &&
    !/semi.?sleeper/i.test(type);
}

function isSeater(bus) {
  const type = getBusType(bus);

  return /seater/i.test(type) &&
    !/semi.?sleeper/i.test(type);
}

function isSemiSleeper(bus) {
  return /semi.?sleeper/i.test(getBusType(bus));
}

function getOperator(bus) {
  return bus.operators?.name ||
    bus.operator_name ||
    bus.operator ||
    "Bus Operator";
}

function getSeats(bus) {
  return Number(
    getValue(
      bus,
      ["available_seats", "seats_available", "seats"],
      0
    )
  ) || 0;
}

function getDepartureHour(bus) {
  const value = getDepartureValue(bus);

  if (!value) return -1;

  const date = new Date(value);

  if (!Number.isNaN(date.getTime())) {
    return Number(
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hourCycle: "h23"
      }).format(date)
    );
  }

  const match = String(value).match(
    /(\d{1,2}):(\d{2})\s*(AM|PM)?/i
  );

  if (!match) return -1;

  let hour = Number(match[1]);

  if (/PM/i.test(match[3] || "") && hour < 12) hour += 12;
  if (/AM/i.test(match[3] || "") && hour === 12) hour = 0;

  return hour;
}

function getDepartureValue(bus) {
  return getValue(
    bus,
    ["departure_time", "departure", "depart_time"],
    ""
  );
}

function getDuration(bus) {
  const start = new Date(getDepartureValue(bus));

  const end = new Date(
    getValue(
      bus,
      ["arrival_time", "arrival", "arrive_time"],
      ""
    )
  );

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime())
  ) {
    return Infinity;
  }

  let duration = (end - start) / 60000;

  if (duration < 0) duration += 1440;

  return duration;
}

function formatTime(value) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(date);
}

function formatDuration(minutes) {
  if (!Number.isFinite(minutes)) {
    return "Not specified";
  }

  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);

  return `${hours}h ${mins}m`;
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function isDemoBus(bus) {
  return String(getValue(bus, ["data_source"], "UNKNOWN"))
    .trim()
    .toUpperCase() === "DEMO";
}

// ==========================================
// FILTER PANEL
// ==========================================

function createFilterPanel() {
  if ($("#buslensFilters")) return;

  const panel = document.createElement("section");

  panel.id = "buslensFilters";
  panel.className = "buslens-filter-panel";

  panel.innerHTML = `
    <h3>Filter & Sort Buses</h3>

    <div class="buslens-filter-grid">

      <label class="bl-check">
        <input type="checkbox" id="blAC">
        AC only
      </label>

      <label class="bl-check">
        <input type="checkbox" id="blSleeper">
        Sleeper
      </label>

      <label class="bl-check">
        <input type="checkbox" id="blSeater">
        Seater
      </label>

      <label class="bl-check">
        <input type="checkbox" id="blSemiSleeper">
        Semi-sleeper
      </label>

      <label>
        Minimum fare (₹)
        <input type="number" id="blMinFare" min="0" placeholder="0">
      </label>

      <label>
        Maximum fare (₹)
        <input type="number" id="blMaxFare" min="0" placeholder="Any">
      </label>

      <label>
        Departure time
        <select id="blDeparture">
          <option value="all">Any time</option>
          <option value="morning">Morning (6 AM–12 PM)</option>
          <option value="afternoon">Afternoon (12–6 PM)</option>
          <option value="evening">Evening (6–10 PM)</option>
          <option value="night">Night (10 PM–6 AM)</option>
        </select>
      </label>

      <label>
        Sort by
        <select id="blSort">
          <option value="recommended">Recommended</option>
          <option value="cheapest">Cheapest fare</option>
          <option value="departure">Earliest departure</option>
          <option value="duration">Shortest journey</option>
        </select>
      </label>

    </div>

    <div class="bl-filter-actions">
      <button type="button" class="bl-apply" id="blApply">
        Apply Filters
      </button>

      <button type="button" class="bl-clear" id="blClear">
        Clear All
      </button>
    </div>

    <div class="bl-filter-count" id="blFilterCount"></div>
  `;

  if (resultsBox?.parentNode) {
    resultsBox.parentNode.insertBefore(panel, resultsBox);
  } else if (form?.parentNode) {
    form.parentNode.insertBefore(panel, form.nextSibling);
  }

  $("#blApply")?.addEventListener("click", applyFilters);
  $("#blClear")?.addEventListener("click", clearFilters);
}

// ==========================================
// FILTER LOGIC
// ==========================================

function applyFilters() {
  if (!allBuses.length) return;

  const acOnly = $("#blAC").checked;
  const sleeper = $("#blSleeper").checked;
  const seater = $("#blSeater").checked;
  const semiSleeper = $("#blSemiSleeper").checked;

  const minValue = $("#blMinFare").value;
  const maxValue = $("#blMaxFare").value;

  const minFare = minValue === "" ? 0 : Number(minValue);
  const maxFare = maxValue === "" ? Infinity : Number(maxValue);

  const departure = $("#blDeparture").value;
  const sort = $("#blSort").value;

  if (
    minFare < 0 ||
    maxFare < 0 ||
    minFare > maxFare
  ) {
    alert("Please enter a valid fare range.");
    return;
  }

  filteredBuses = allBuses.filter(bus => {
    const fare = getFare(bus);
    const hour = getDepartureHour(bus);

    if (acOnly && !isAC(bus)) return false;
    if (sleeper && !isSleeper(bus)) return false;
    if (seater && !isSeater(bus)) return false;
    if (semiSleeper && !isSemiSleeper(bus)) return false;

    if (fare < minFare || fare > maxFare) return false;

    if (departure === "morning" && !(hour >= 6 && hour < 12)) {
      return false;
    }

    if (departure === "afternoon" && !(hour >= 12 && hour < 18)) {
      return false;
    }

    if (departure === "evening" && !(hour >= 18 && hour < 22)) {
      return false;
    }

    if (departure === "night" && !(hour >= 22 || (hour >= 0 && hour < 6))) {
      return false;
    }

    return true;
  });

  if (sort === "cheapest") {
    filteredBuses.sort((a, b) => getFare(a) - getFare(b));
  }

  if (sort === "departure") {
    filteredBuses.sort((a, b) => {
      const ah = getDepartureHour(a);
      const bh = getDepartureHour(b);

      if (ah < 0) return 1;
      if (bh < 0) return -1;

      return ah - bh;
    });
  }

  if (sort === "duration") {
    filteredBuses.sort((a, b) => getDuration(a) - getDuration(b));
  }

  renderBuses(filteredBuses);
  updateFilterCount();
}

// ==========================================
// CLEAR FILTERS
// ==========================================

function clearFilters() {
  $("#blAC").checked = false;
  $("#blSleeper").checked = false;
  $("#blSeater").checked = false;
  $("#blSemiSleeper").checked = false;

  $("#blMinFare").value = "";
  $("#blMaxFare").value = "";

  $("#blDeparture").value = "all";
  $("#blSort").value = "recommended";

  filteredBuses = [...allBuses];

  renderBuses(filteredBuses);
  updateFilterCount();
}

// ==========================================
// FILTER COUNT
// ==========================================

function updateFilterCount() {
  const count = $("#blFilterCount");

  if (!count) return;

  count.textContent =
    `Showing ${filteredBuses.length} of ${allBuses.length} ${demoMode ? "sample" : "real"} buses`;
}

// ==========================================
// BUS CARDS + SAVE JOURNEY
// ==========================================

function renderBuses(buses) {
  if (!resultsBox) return;

  if (!buses.length) {
    resultsBox.innerHTML = `
      <div class="bl-empty">
        <h3>No ${demoMode ? "demo" : "real"} buses found</h3>
        <p>${demoMode
          ? "There are no sample buses for this route and date."
          : "No real bus listings are available for this route and date. Try Demo Mode to view sample listings."}</p>
      </div>
    `;
    return;
  }

  resultsBox.innerHTML = buses.map(bus => {
    const fare = getFare(bus);
    const operator = getOperator(bus);
    const route = bus.routes || {};

    const source =
      route.source ||
      bus.source ||
      bus.from_city ||
      "";

    const destination =
      route.destination ||
      bus.destination ||
      bus.to_city ||
      "";

    const departure = formatTime(getDepartureValue(bus));

    const arrival = formatTime(
      getValue(bus, ["arrival_time", "arrival", "arrive_time"], "")
    );

    const type = getBusType(bus) || "Bus";
    const seats = getSeats(bus);
    const duration = formatDuration(getDuration(bus));
    const demo = isDemoBus(bus);

    const saveButton = demo
      ? ""
      : `
        <button
          type="button"
          class="bl-save-journey"
          data-route-id="${safeText(route.id || "")}"
        >
          Save Journey
        </button>
      `;

    return `
      <article class="bl-bus-card">

        <h3>${safeText(operator)}</h3>

        ${demo ? `
          <div class="bl-demo-warning">
            DEMO — SAMPLE DATA ONLY — NOT BOOKABLE
          </div>
        ` : ""}

        <p>
          <strong>${safeText(source)}</strong>
          →
          <strong>${safeText(destination)}</strong>
        </p>

        <p>
          <strong>Departure:</strong>
          ${safeText(departure)}
        </p>

        <p>
          <strong>Arrival:</strong>
          ${safeText(arrival)}
        </p>

        <p>
          <strong>Duration:</strong>
          ${safeText(duration)}
        </p>

        <p>
          <strong>Bus type:</strong>
          ${safeText(type)}
        </p>

        <p>
          <strong>Available seats:</strong>
          ${seats}
        </p>

        <div class="bl-bus-price">
          ₹${fare.toLocaleString("en-IN")}
        </div>

        <p class="bl-bus-meta">
          ${safeText(bus.currency || "INR")} · ${demo ? "Demo listing" : "Database listing"}
        </p>

        ${saveButton}
      </article>
    `;
  }).join("");

  // Save Journey is available only for non-demo records.
  resultsBox.querySelectorAll(".bl-save-journey").forEach(button => {
    button.addEventListener("click", async () => {
      const routeId = button.dataset.routeId;

      if (!routeId) {
        alert("Route ID is missing.");
        return;
      }

      try {
        const user = await getCurrentUser();

        if (!user) {
          alert("Please sign in to save a journey.");
          return;
        }

        button.disabled = true;
        button.textContent = "Saving...";

        await saveJourney(routeId);

        button.textContent = "Saved ✓";
        alert("Journey saved successfully!");
      } catch (error) {
        console.error("BusLens save journey error:", error);
        button.textContent = "Save Journey";
        alert("Could not save journey. Please try again.");
      } finally {
        button.disabled = false;
      }
    });
  });
}

// ==========================================
// BUS SEARCH
// ==========================================

if (form) {
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (searchInProgress) return;

    const source = fromInput?.value?.trim();
    const destination = toInput?.value?.trim();
    const date = dateInput?.value;

    if (!source || !destination || !date) {
      alert("Please enter source, destination and journey date.");
      return;
    }

    if (source.toLowerCase() === destination.toLowerCase()) {
      alert("Source and destination must be different.");
      return;
    }

    searchInProgress = true;

    if (resultsBox) {
      resultsBox.innerHTML = `
        <div class="bl-search-loading">
          Searching ${demoMode ? "sample" : "real"} buses...
        </div>
      `;
    }

    try {
      // Validate the search through the BusLens Edge Function.
let gateway = null;

try {
  gateway = await validateInventorySearch(source, destination, date);
  console.log("BusLens gateway response:", gateway);
} catch (gatewayError) {
  console.warn("Inventory gateway unavailable:", gatewayError);
}

console.log("BusLens gateway response:", gateway);
      const result = await searchBuses(
        source,
        destination,
        date,
        demoMode
      );

      // The backend returns only DEMO records in Demo Mode,
      // and excludes DEMO records in Real Search mode.
      allBuses = Array.isArray(result) ? result : [];

      filteredBuses = [...allBuses];

      createFilterPanel();
      renderBuses(filteredBuses);
      updateFilterCount();

    } catch (error) {
      console.error("BusLens search error:", error);

      allBuses = [];
      filteredBuses = [];

      if (resultsBox) {
        resultsBox.innerHTML = `
          <div class="bl-empty">
            <h3>Search failed</h3>
            <p>${safeText(error.message || "Please try again.")}</p>
          </div>
        `;
      }

    } finally {
      searchInProgress = false;
    }
  });
} else {
  console.error("BusLens: Search form not found.");
}

// ==========================================
// BACKEND CONNECTION
// ==========================================

(async function checkConnection() {
  try {
    const status = await testBackendConnection();
    console.log("BusLens backend:", status.message);
  } catch (error) {
    console.warn("BusLens connection error:", error);
  }
})();

// ==========================================
// READY
// ==========================================

console.log("BusLens V6 Search Controller Loaded.");
