import {
  searchBuses,
  testBackendConnection
} from "./backend.js";

// ==========================================
// BUSLENS V6 - ADVANCED FILTER & SORT ENGINE
// ==========================================

const $ = (selector) => document.querySelector(selector);

const form = $("#searchForm") || $("form");

const sourceInput =
  $("#fromCity") ||
  $("#from") ||
  $('[name="source"]') ||
  $('[name="from"]');

const destinationInput =
  $("#toCity") ||
  $("#to") ||
  $('[name="destination"]') ||
  $('[name="to"]');

const dateInput =
  $("#journeyDate") ||
  $("#travelDate") ||
  $("#date") ||
  $('[name="date"]');

const resultsContainer =
  $("#busList") ||
  $("#busResults") ||
  $("#bus-results") ||
  $("#searchResults") ||
  $("#results");

const routeText = $("#routeText");

let statusContainer = $("#buslens-backend-status");

if (!statusContainer && form) {
  statusContainer = document.createElement("div");
  statusContainer.id = "buslens-backend-status";
  statusContainer.setAttribute("role", "status");
  form.insertAdjacentElement("afterend", statusContainer);
}

let filterContainer = $("#buslens-filters");

if (!filterContainer && resultsContainer) {
  filterContainer = document.createElement("section");
  filterContainer.id = "buslens-filters";
  resultsContainer.insertAdjacentElement("beforebegin", filterContainer);
}

let allTrips = [];
let filteredTrips = [];
let activeSearch = false;

const filters = {
  types: [],
  time: "all",
  minFare: 0,
  maxFare: Infinity,
  operator: "all",
  minSeats: 0,
  sort: "recommended"
};

// ==========================================
// STYLES
// ==========================================

(function addFilterStyles() {
  if ($("#buslens-filter-styles")) return;

  const style = document.createElement("style");
  style.id = "buslens-filter-styles";

  style.textContent = `
    #buslens-filters {
      margin: 20px 0;
      padding: 18px;
      border: 1px solid #dce3ee;
      border-radius: 18px;
      background: var(--card-bg, #fff);
      color: var(--text-color, #222);
      font-family: inherit;
    }

    #buslens-filters * {
      box-sizing: border-box;
    }

    .bl-filter-heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 16px;
    }

    .bl-filter-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 16px;
    }

    .bl-filter-group {
      padding: 12px;
      border: 1px solid #e5eaf2;
      border-radius: 12px;
    }

    .bl-filter-group label {
      display: block;
      margin: 8px 0;
      font-size: 14px;
    }

    .bl-filter-group input,
    .bl-filter-group select {
      max-width: 100%;
    }

    .bl-filter-group select,
    .bl-filter-group input[type="number"] {
      width: 100%;
      padding: 10px;
      border: 1px solid #ccd5e2;
      border-radius: 8px;
      background: var(--card-bg, #fff);
      color: var(--text-color, #222);
    }

    .bl-filter-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 16px;
    }

    .bl-filter-btn {
      padding: 11px 18px;
      border: 0;
      border-radius: 10px;
      background: #173b73;
      color: white;
      font-weight: 600;
      cursor: pointer;
    }

    .bl-filter-btn.secondary {
      background: #e8edf5;
      color: #173b73;
    }

    .bl-filter-summary {
      margin: 12px 0;
      font-size: 14px;
      color: var(--text-color, #444);
    }

    .bl-filter-chip {
      display: inline-block;
      padding: 6px 10px;
      margin: 4px;
      border-radius: 20px;
      background: #e7efff;
      color: #173b73;
      font-size: 12px;
    }

    .buslens-result-card {
      box-shadow: 0 3px 12px rgba(0,0,0,.04);
    }

    @media(max-width:600px) {
      #buslens-filters {
        padding: 12px;
      }

      .bl-filter-grid {
        grid-template-columns: 1fr;
      }
    }
  `;

  document.head.appendChild(style);
})();

// ==========================================
// HELPERS
// ==========================================

function status(message, type = "info") {
  if (!statusContainer) return;

  statusContainer.textContent = message;
  statusContainer.dataset.state = type;
  statusContainer.style.padding = "12px";
  statusContainer.style.margin = "12px 0";
  statusContainer.style.borderRadius = "10px";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]);
}

function formatTime(value) {
  if (!value) return "Not provided";

  const text = String(value);

  if (/^\d{2}:\d{2}(:\d{2})?$/.test(text)) {
    const [hours, minutes] = text.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const displayHour = hours % 12 || 12;

    return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return escapeHTML(text);
  }

  return parsed.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getMinutes(value) {
  if (!value) return null;

  const text = String(value);

  const match = text.match(/^(\d{1,2}):(\d{2})/);

  if (match) {
    return Number(match[1]) * 60 + Number(match[2]);
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return null;

  return parsed.getHours() * 60 + parsed.getMinutes();
}

function getDuration(trip) {
  const departure = getMinutes(trip.departure_time);
  const arrival = getMinutes(trip.arrival_time);

  if (departure == null || arrival == null) return null;

  let duration = arrival - departure;

  if (duration < 0) duration += 1440;

  return duration;
}

function getBusType(trip) {
  return String(trip.bus_type || "").toLowerCase();
}

function getOperator(trip) {
  return trip.operators?.name || "Bus Operator";
}

function isAC(trip) {
  const type = getBusType(trip);

  if (type.includes("non-ac") || type.includes("non ac") ||
      type.includes("nonac") || type.includes("non a/c")) {
    return false;
  }

  return type.includes("ac") || type.includes("a/c");
}

function isSleeper(trip) {
  return getBusType(trip).includes("sleeper");
}

function isSeater(trip) {
  return getBusType(trip).includes("seater");
}

function isSemiSleeper(trip) {
  return getBusType(trip).includes("semi");
}

function getDeparturePeriod(trip) {
  const mins = getMinutes(trip.departure_time);

  if (mins == null) return "unknown";

  if (mins >= 300 && mins < 540) return "early";
  if (mins >= 540 && mins < 720) return "morning";
  if (mins >= 720 && mins < 1020) return "afternoon";
  if (mins >= 1020 && mins < 1260) return "evening";

  return "night";
}

// ==========================================
// FILTER INTERFACE
// ==========================================

function buildFilterUI() {
  if (!filterContainer) return;

  const operators = [...new Set(
    allTrips.map(getOperator)
  )].sort();

  const maxFare = Math.max(
    0,
    ...allTrips.map((trip) => Number(trip.fare) || 0)
  );

  filterContainer.innerHTML = `
    <div class="bl-filter-heading">
      <h2>Filter & Sort Buses</h2>
      <span>Find your best journey</span>
    </div>

    <div class="bl-filter-grid">

      <div class="bl-filter-group">
        <strong>Bus type</strong>

        <label>
          <input type="checkbox" data-type="ac">
          AC
        </label>

        <label>
          <input type="checkbox" data-type="nonac">
          Non-AC
        </label>

        <label>
          <input type="checkbox" data-type="sleeper">
          Sleeper
        </label>

        <label>
          <input type="checkbox" data-type="seater">
          Seater
        </label>

        <label>
          <input type="checkbox" data-type="semi">
          Semi-sleeper
        </label>
      </div>

      <div class="bl-filter-group">
        <strong>Fare range (₹)</strong>

        <label>Minimum fare</label>
        <input
          type="number"
          id="bl-min-fare"
          min="0"
          value="0"
        >

        <label>Maximum fare</label>
        <input
          type="range"
          id="bl-max-fare"
          min="0"
          max="${maxFare || 1000}"
          value="${maxFare || 1000}"
        >

        <p>
          Up to ₹<span id="bl-fare-display">${maxFare}</span>
        </p>
      </div>

      <div class="bl-filter-group">
        <strong>Departure time</strong>

        <select id="bl-time">
          <option value="all">Any time</option>
          <option value="early">Early morning (5–9 AM)</option>
          <option value="morning">Morning (9 AM–12 PM)</option>
          <option value="afternoon">Afternoon (12–5 PM)</option>
          <option value="evening">Evening (5–9 PM)</option>
          <option value="night">Night (9 PM–5 AM)</option>
        </select>
      </div>

      <div class="bl-filter-group">
        <strong>Bus operator</strong>

        <select id="bl-operator">
          <option value="all">All operators</option>

          ${operators.map((operator) => `
            <option value="${escapeHTML(operator)}">
              ${escapeHTML(operator)}
            </option>
          `).join("")}
        </select>

        <label>Minimum available seats</label>

        <input
          type="number"
          id="bl-seats"
          min="0"
          value="0"
        >
      </div>

      <div class="bl-filter-group">
        <strong>Sort results</strong>

        <select id="bl-sort">
          <option value="recommended">Recommended</option>
          <option value="cheapest">Lowest fare</option>
          <option value="fastest">Shortest journey</option>
          <option value="departure">Earliest departure</option>
        </select>
      </div>

    </div>

    <div class="bl-filter-actions">
      <button class="bl-filter-btn" id="bl-apply">
        Apply Filters
      </button>

      <button class="bl-filter-btn secondary" id="bl-clear">
        Clear All
      </button>
    </div>

    <div class="bl-filter-summary" id="bl-filter-summary"></div>
    <div id="bl-filter-chips"></div>
  `;

  const fareSlider = $("#bl-max-fare");

  fareSlider?.addEventListener("input", () => {
    $("#bl-fare-display").textContent = fareSlider.value;
  });

  $("#bl-apply")?.addEventListener("click", applyFilters);

  $("#bl-clear")?.addEventListener("click", () => {
    filters.types = [];
    filters.time = "all";
    filters.minFare = 0;
    filters.maxFare = maxFare || Infinity;
    filters.operator = "all";
    filters.minSeats = 0;
    filters.sort = "recommended";

    buildFilterUI();
    applyFilters();
  });
}

// ==========================================
// FILTER ENGINE
// ==========================================

function applyFilters() {
  if (!activeSearch) return;

  filters.types = [
    ...filterContainer.querySelectorAll("[data-type]:checked")
  ].map((input) => input.dataset.type);

  filters.time = $("#bl-time")?.value || "all";
  filters.minFare = Number($("#bl-min-fare")?.value || 0);
  filters.maxFare = Number($("#bl-max-fare")?.value || Infinity);
  filters.operator = $("#bl-operator")?.value || "all";
  filters.minSeats = Number($("#bl-seats")?.value || 0);
  filters.sort = $("#bl-sort")?.value || "recommended";

  filteredTrips = allTrips.filter((trip) => {
    const fare = Number(trip.fare);
    const seats = Number(trip.available_seats);

    if (filters.types.includes("ac") && !isAC(trip)) return false;

    if (filters.types.includes("nonac") && isAC(trip)) return false;

    if (filters.types.includes("sleeper") && !isSleeper(trip)) return false;

    if (filters.types.includes("seater") && !isSeater(trip)) return false;

    if (filters.types.includes("semi") && !isSemiSleeper(trip)) return false;

    if (Number.isFinite(fare)) {
      if (fare < filters.minFare || fare > filters.maxFare) return false;
    } else if (filters.minFare > 0 || filters.maxFare < Infinity) {
      return false;
    }

    if (filters.time !== "all" &&
        getDeparturePeriod(trip) !== filters.time) {
      return false;
    }

    if (filters.operator !== "all" &&
        getOperator(trip) !== filters.operator) {
      return false;
    }

    if (filters.minSeats > 0) {
      if (!Number.isFinite(seats) || seats < filters.minSeats) {
        return false;
      }
    }

    return true;
  });

  if (filters.sort === "cheapest") {
    filteredTrips.sort((a, b) =>
      (Number(a.fare) || Infinity) -
      (Number(b.fare) || Infinity)
    );
  }

  if (filters.sort === "fastest") {
    filteredTrips.sort((a, b) =>
      (getDuration(a) ?? Infinity) -
      (getDuration(b) ?? Infinity)
    );
  }

  if (filters.sort === "departure") {
    filteredTrips.sort((a, b) =>
      (getMinutes(a.departure_time) ?? Infinity) -
      (getMinutes(b.departure_time) ?? Infinity)
    );
  }

  renderTrips(filteredTrips);
  renderFilterSummary();
}

function renderFilterSummary() {
  const summary = $("#bl-filter-summary");
  const chips = $("#bl-filter-chips");

  if (summary) {
    summary.textContent =
      `${filteredTrips.length} of ${allTrips.length} buses match your filters.`;
  }

  if (!chips) return;

  const active = [];

  filters.types.forEach((type) => active.push(type.toUpperCase()));

  if (filters.time !== "all") active.push(filters.time);

  if (filters.minFare > 0) {
    active.push(`Min ₹${filters.minFare}`);
  }

  if (filters.maxFare < Infinity) {
    active.push(`Max ₹${filters.maxFare}`);
  }

  if (filters.operator !== "all") {
    active.push(filters.operator);
  }

  if (filters.minSeats > 0) {
    active.push(`${filters.minSeats}+ seats`);
  }

  chips.innerHTML = active.map((item) => `
    <span class="bl-filter-chip">${escapeHTML(item)}</span>
  `).join("");
}

// ==========================================
// BUS RESULT CARDS
// ==========================================

function renderTrips(trips) {
  if (!resultsContainer) return;

  if (!trips.length) {
    resultsContainer.innerHTML = `
      <div class="buslens-empty">
        <h3>No matching buses</h3>
        <p>
          Try changing your filters, route or travel date.
        </p>
      </div>
    `;
    return;
  }

  resultsContainer.innerHTML = trips.map((trip) => {
    const operator = getOperator(trip);
    const route = trip.routes || {};

    const fare = trip.fare == null
      ? "Fare unavailable"
      : `₹${Number(trip.fare).toLocaleString("en-IN")}`;

    const duration = getDuration(trip);

    const durationText = duration == null
      ? "Not provided"
      : `${Math.floor(duration / 60)}h ${duration % 60}m`;

    return `
      <article class="buslens-result-card"
        style="
          border:1px solid #ddd;
          border-radius:16px;
          padding:18px;
          margin:12px 0;
          background:var(--card-bg,#fff);
          color:var(--text-color,#222)
        ">

        <h3>${escapeHTML(operator)}</h3>

        <p>
          ${escapeHTML(route.source || "")}
          →
          ${escapeHTML(route.destination || "")}
        </p>

        <p>
          <strong>Departure:</strong>
          ${formatTime(trip.departure_time)}
        </p>

        <p>
          <strong>Arrival:</strong>
          ${formatTime(trip.arrival_time)}
        </p>

        <p>
          <strong>Journey duration:</strong>
          ${escapeHTML(durationText)}
        </p>

        <p>
          <strong>Bus type:</strong>
          ${escapeHTML(trip.bus_type || "Not provided")}
        </p>

        <p>
          <strong>Available seats:</strong>
          ${escapeHTML(trip.available_seats ?? "Unknown")}
        </p>

        <h3>${fare}</h3>

        <small>
          Source: ${escapeHTML(trip.data_source || "BusLens database")}
          · Not a confirmed booking
        </small>
      </article>
    `;
  }).join("");
}

// ==========================================
// SEARCH FORM
// ==========================================

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();

    const source = sourceInput?.value?.trim();
    const destination = destinationInput?.value?.trim();
    const date = dateInput?.value;

    if (!source || !destination || !date) {
      status(
        "Please enter source, destination and travel date.",
        "error"
      );
      return;
    }

    if (routeText) {
      routeText.textContent = `${source} → ${destination}`;
    }

    status("Searching BusLens database...", "info");

    if (resultsContainer) {
      resultsContainer.innerHTML = `
        <p>Searching for matching database records...</p>
      `;
    }

    if (filterContainer) {
      filterContainer.innerHTML = "";
    }

    try {
      const trips = await searchBuses(source, destination, date);

      allTrips = trips;
      activeSearch = true;

      buildFilterUI();

      // Initially display all returned buses.
      filteredTrips = [...allTrips];

      renderTrips(filteredTrips);
      renderFilterSummary();

      status(
        `${trips.length} database result(s). These are database records, not confirmed live provider inventory.`,
        "success"
      );
    } catch (error) {
      console.error("BusLens database search error:", error);

      status(
        "Database error: " + (error?.message || String(error)),
        "error"
      );

      if (resultsContainer) {
        resultsContainer.innerHTML = `
          <div class="buslens-empty">
            <h3>Search temporarily unavailable</h3>
            <p>BusLens could not retrieve database results.</p>
          </div>
        `;
      }
    }
  }, true);
} else {
  status("BusLens search form was not found.", "error");
}

// ==========================================
// BACKEND CONNECTION CHECK
// ==========================================

(async () => {
  try {
    const result = await testBackendConnection();

    status(
      result.message,
      result.connected ? "success" : "error"
    );
  } catch (error) {
    status(
      "Unable to connect to the BusLens database.",
      "error"
    );
  }
})();