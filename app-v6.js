
import {
  searchBuses,
  testBackendConnection
} from "./backend.js";

// ==========================================
// BUSLENS V6 — SEARCH, FILTER & SORT
// ==========================================

const $ = (selector) => document.querySelector(selector);

let allBuses = [];
let filteredBuses = [];

const form = $("#searchForm") || $("form");
const fromInput = $("#fromCity") || $("#from");
const toInput = $("#toCity") || $("#to");
const dateInput = $("#journeyDate") || $("#travelDate") || $("#date");

const resultsBox =
  $("#busResults") ||
  $("#results") ||
  $("#searchResults") ||
  $("#resultsContainer");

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
.bl-demo-warning {
  color: #b45309;
  font-size: 12px;
  margin-top: 10px;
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

function getDeparture(bus) {
  return String(
    getValue(bus, ["departure_time", "departure", "depart_time"], "")
  );
}

function getBusType(bus) {
  return String(
    getValue(bus, ["bus_type", "busType", "type"], "")
  ).toLowerCase();
}

function isAC(bus) {
  const value = getValue(bus, ["is_ac", "ac", "air_conditioned"], null);

  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;

  return /ac|air.?condition/i.test(getBusType(bus));
}

function isSleeper(bus) {
  return /sleeper/i.test(getBusType(bus));
}

function isSeater(bus) {
  return /seater|seat/i.test(getBusType(bus));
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
    getValue(bus, ["available_seats", "seats_available", "seats"], 0)
  ) || 0;
}

function getDepartureHour(bus) {
  const value = getDeparture(bus);

  const match = value.match(/(\d{1,2}):(\d{2})/);

  if (!match) return -1;

  let hour = Number(match[1]);

  if (/pm/i.test(value) && hour < 12) hour += 12;
  if (/am/i.test(value) && hour === 12) hour = 0;

  return hour;
}

function getDuration(bus) {
  const start = new Date(bus.departure_time);
  const end = new Date(bus.arrival_time);

  if (
    !Number.isNaN(start.getTime()) &&
    !Number.isNaN(end.getTime())
  ) {
    let mins = (end - start) / 60000;

    if (mins < 0) mins += 1440;

    return mins;
  }

  return Infinity;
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

// ==========================================
// FILTER PANEL
// ==========================================

function createFilterPanel() {
  if ($("#buslensFilters")) return;

  const panel = document.createElement("section");

  panel.id = "buslensFilters";
  panel.className = "buslens-filter-panel";

  panel.innerHTML = `
    <h3>Filter & Sort</h3>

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
      <button class="bl-apply" id="blApply">Apply Filters</button>
      <button class="bl-clear" id="blClear">Clear All</button>
    </div>

    <div class="bl-filter-count" id="blFilterCount"></div>
  `;

  const target = resultsBox || form;

  if (target) {
    target.parentNode.insertBefore(panel, target);
  }

  $("#blApply").addEventListener("click", applyFilters);
  $("#blClear").addEventListener("click", clearFilters);
}

// ==========================================
// APPLY FILTERS
// ==========================================

function applyFilters() {
  if (!allBuses.length) return;

  const acOnly = $("#blAC").checked;
  const sleeper = $("#blSleeper").checked;
  const seater = $("#blSeater").checked;
  const semiSleeper = $("#blSemiSleeper").checked;

  const minFare = Number($("#blMinFare").value) || 0;
  const maxFare = Number($("#blMaxFare").value) || Infinity;

  const departure = $("#blDeparture").value;
  const sort = $("#blSort").value;

  filteredBuses = allBuses.filter(bus => {
    const fare = getFare(bus);
    const hour = getDepartureHour(bus);

    if (acOnly && !isAC(bus)) return false;
    if (sleeper && !isSleeper(bus)) return false;
    if (seater && !isSeater(bus)) return false;
    if (semiSleeper && !isSemiSleeper(bus)) return false;

    if (fare < minFare) return false;
    if (fare > maxFare) return false;

    if (departure === "morning" && !(hour >= 6 && hour < 12)) return false;
    if (departure === "afternoon" && !(hour >= 12 && hour < 18)) return false;
    if (departure === "evening" && !(hour >= 18 && hour < 22)) return false;
    if (departure === "night" && !(hour >= 22 || (hour >= 0 && hour < 6))) return false;

    return true;
  });

  if (sort === "cheapest") {
    filteredBuses.sort((a, b) => getFare(a) - getFare(b));
  }

  if (sort === "departure") {
    filteredBuses.sort((a, b) =>
      getDepartureHour(a) - getDepartureHour(b)
    );
  }

  if (sort === "duration") {
    filteredBuses.sort((a, b) => getDuration(a) - getDuration(b));
  }

  renderBuses(filteredBuses);

  const count = $("#blFilterCount");

  if (count) {
    count.textContent =
      `Showing ${filteredBuses.length} of ${allBuses.length} buses`;
  }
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

  $("#blFilterCount").textContent =
    `Showing ${allBuses.length} of ${allBuses.length} buses`;
}

// ==========================================
// BUS CARDS
// ==========================================

function renderBuses(buses) {
  if (!resultsBox) return;

  if (!buses.length) {
    resultsBox.innerHTML = `
      <div class="bl-bus-card">
        <h3>No buses found</h3>
        <p>Try changing your filters.</p>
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

    const departure = getDeparture(bus);

    const arrival = getValue(
      bus,
      ["arrival_time", "arrival", "arrive_time"],
      "Not specified"
    );

    const type = getBusType(bus) || "Bus";

    const seats = getSeats(bus);

    const dataSource = String(
      getValue(bus, ["data_source"], "UNKNOWN")
    ).toUpperCase();

    return `
      <article class="bl-bus-card">

        <h3>${safeText(operator)}</h3>

        <p>
          <strong>${safeText(source)}</strong>
          →
          <strong>${safeText(destination)}</strong>
        </p>

        <p>Departure: ${safeText(departure)}</p>
        <p>Arrival: ${safeText(arrival)}</p>

        <p>Bus type: ${safeText(type)}</p>

        <p>Available seats: ${seats}</p>

        <div class="bl-bus-price">
          ₹${fare}
        </div>

        ${
          dataSource === "DEMO"
          ? `<p class="bl-demo-warning">
              Demo listing — fare and availability are not confirmed.
            </p>`
          : ""
        }

      </article>
    `;
  }).join("");
}

// ==========================================
// BUS SEARCH
// ==========================================

if (form) {
  form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const source = fromInput?.value?.trim();
    const destination = toInput?.value?.trim();
    const date = dateInput?.value;

    if (!source || !destination || !date) {
      alert("Please enter source, destination and journey date.");
      return;
    }

    if (resultsBox) {
      resultsBox.innerHTML = "<p>Searching buses...</p>";
    }

    try {
      const result = await searchBuses(source, destination, date);

      allBuses = Array.isArray(result)
        ? result
        : result?.data || result?.buses || [];

      filteredBuses = [...allBuses];

      createFilterPanel();
      renderBuses(allBuses);

      const count = $("#blFilterCount");

      if (count) {
        count.textContent =
          `Showing ${allBuses.length} buses`;
      }

    } catch (error) {
      console.error("BusLens search error:", error);

      if (resultsBox) {
        resultsBox.innerHTML = `
          <div class="bl-bus-card">
            <h3>Search failed</h3>
            <p>Please check your connection and try again.</p>
          </div>
        `;
      }
    }
  });
}

// ==========================================
// BACKEND CONNECTION CHECK
// ==========================================

try {
  testBackendConnection();
} catch (error) {
  console.warn("BusLens backend connection check:", error);
}

console.log("BusLens V6 Filter & Sort loaded.");
