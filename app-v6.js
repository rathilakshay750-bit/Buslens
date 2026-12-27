
import {
  searchBuses,
  testBackendConnection
} from "./backend.js";

// ==========================================
// BUSLENS V6 - DATABASE SEARCH CONTROLLER
// Compatible with existing BusLens index.html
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

// PostgreSQL time fields can look like "08:30:00".
// Avoid parsing them as dates.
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

function renderTrips(trips) {
  if (!resultsContainer) return;

  if (!trips.length) {
    resultsContainer.innerHTML = `
      <div class="buslens-empty">
        <h3>No database buses found</h3>
        <p>
          There are currently no matching records in the BusLens database.
          Try another route or date.
        </p>
      </div>
    `;
    return;
  }

  resultsContainer.innerHTML = trips.map((trip) => {
    const operator = trip.operators?.name || "Bus Operator";
    const route = trip.routes || {};

    const fare = trip.fare == null
      ? "Fare unavailable"
      : `₹${Number(trip.fare).toLocaleString("en-IN")}`;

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
// Capture phase prevents the existing demo
// submit handler from competing with V6.
// ==========================================

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();

    const source = sourceInput?.value?.trim();
    const destination = destinationInput?.value?.trim();
    const date = dateInput?.value;

    if (!source || !destination || !date) {
      status("Please enter source, destination and travel date.", "error");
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

    try {
      const trips = await searchBuses(
        source,
        destination,
        date
      );

      renderTrips(trips);

      status(
        `${trips.length} database result(s). These are database records, not confirmed live provider inventory.`,
        "success"
      );
    } catch (error) {
      console.error("BusLens database search error:", error);

      status(
        "Database search failed. Check your Supabase configuration and database policies.",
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
