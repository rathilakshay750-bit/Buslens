
import {
  searchBuses,
  testBackendConnection
} from "./backend.js";

// ==========================================
// BUSLENS V6 - SEARCH UI CONTROLLER
// ==========================================

const $ = (selector) => document.querySelector(selector);

const form =
  $("#searchForm") ||
  $("form");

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

let resultsContainer =
  $("#busResults") ||
  $("#bus-results") ||
  $("#searchResults") ||
  $("#results");

let statusContainer =
  $("#buslens-backend-status");

if (!statusContainer) {
  statusContainer = document.createElement("div");
  statusContainer.id = "buslens-backend-status";
  statusContainer.setAttribute("role", "status");

  if (form) {
    form.insertAdjacentElement("afterend", statusContainer);
  }
}

if (!resultsContainer && form) {
  resultsContainer = document.createElement("section");
  resultsContainer.id = "busResults";
  resultsContainer.style.marginTop = "24px";
  form.insertAdjacentElement("afterend", resultsContainer);
}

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
  }[char]));
}

function formatTime(value) {
  if (!value) return "Not provided";

  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderTrips(trips) {
  if (!resultsContainer) return;

  if (!trips.length) {
    resultsContainer.innerHTML = `
      <div class="buslens-empty">
        <h3>No database buses found</h3>
        <p>Try another route or date.</p>
      </div>
    `;
    return;
  }

  resultsContainer.innerHTML = trips.map((trip) => {
    const operator = trip.operators?.name || "Bus Operator";
    const route = trip.routes || {};

    const fare = trip.fare == null
      ? "Fare unavailable"
      : `${escapeHTML(trip.currency || "INR")} ${Number(trip.fare).toLocaleString("en-IN")}`;

    return `
      <article class="buslens-result-card"
        style="border:1px solid #ddd;border-radius:16px;padding:18px;margin:12px 0;background:var(--card-bg,#fff);color:var(--text-color,#222)">
        
        <h3>${escapeHTML(operator)}</h3>

        <p>
          ${escapeHTML(route.source || "")}
          →
          ${escapeHTML(route.destination || "")}
        </p>

        <p><strong>Departure:</strong> ${formatTime(trip.departure_time)}</p>

        <p><strong>Arrival:</strong> ${formatTime(trip.arrival_time)}</p>

        <p><strong>Bus type:</strong> ${escapeHTML(trip.bus_type || "Not provided")}</p>

        <p><strong>Available seats:</strong> ${escapeHTML(trip.available_seats ?? "Unknown")}</p>

        <h3>${fare}</h3>

        <small>Source: ${escapeHTML(trip.data_source || "Database")} · Not a confirmed booking</small>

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

    const source = sourceInput?.value?.trim();
    const destination = destinationInput?.value?.trim();
    const date = dateInput?.value;

    if (!source || !destination || !date) {
      status("Please enter source, destination and travel date.", "error");
      return;
    }

    status("Searching BusLens database...");

    if (resultsContainer) {
      resultsContainer.innerHTML = "";
    }

    try {
      const trips = await searchBuses(
        source,
        destination,
        date
      );

      renderTrips(trips);

      status(
        `${trips.length} database result(s). These are not live provider listings unless an authorized live feed is connected.`,
        "success"
      );
    } catch (error) {
      status(
        `Search failed: ${error.message}`,
        "error"
      );

      if (resultsContainer) {
        resultsContainer.innerHTML = `
          <p>Database search is currently unavailable.</p>
          <p>Please check the Supabase configuration and database policies.</p>
        `;
      }
    }
  });
} else {
  status("Search form not detected. Frontend needs matching form fields.", "error");
}

// ==========================================
// BACKEND HEALTH CHECK
// ==========================================

(async () => {
  try {
    const result = await testBackendConnection();

    status(
      result.message,
      result.connected ? "success" : "error"
    );
  } catch (error) {
    status(error.message, "error");
  }
})();
