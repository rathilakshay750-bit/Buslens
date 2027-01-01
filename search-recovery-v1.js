import { searchBuses } from "./backend.js?v=14";

(() => {
  if (window.__BUSLENS_SEARCH_RECOVERY__) return;
  window.__BUSLENS_SEARCH_RECOVERY__ = true;

  const $ = selector => document.querySelector(selector);
  const form = $("#searchForm");
  const results = $("#busResults");
  if (!form || !results) {
    console.error("BusLens recovery search: form or results container missing.");
    return;
  }

  const status = message => {
    let node = $("#blSearchStatus");
    if (!node) {
      node = document.createElement("div");
      node.id = "blSearchStatus";
      node.className = "bl-search-status";
      results.parentNode.insertBefore(node, results);
    }
    node.textContent = message;
  };

  const formatTime = value => {
    if (!value) return "Time not supplied";
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? String(value)
      : new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(d);
  };

  const addText = (parent, tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value == null ? "" : String(value);
    parent.appendChild(node);
    return node;
  };

  const render = (rows, isDemo, source, destination, date) => {
    results.replaceChildren();
    const heading = document.createElement("div");
    heading.className = "bl-recovery-heading";
    addText(heading, "h3", "", rows.length ? (isDemo ? "Sample journeys" : "Matching journeys") : "No journeys found");
    addText(heading, "p", "", source + " → " + destination + " · " + date);
    results.appendChild(heading);

    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "bl-empty";
      addText(empty, "p", "", isDemo
        ? "No sample listings are available for this route and date."
        : "No live or database listings were returned. Try another date or enable the demo preview to explore fictional sample journeys.");
      results.appendChild(empty);
      return;
    }

    rows.forEach(bus => {
      const card = document.createElement("article");
      card.className = "bl-bus-card bl-recovery-card";
      const operator = bus.operators?.name || bus.operator_name || bus.operator || "Operator not supplied";
      const fare = Number(bus.fare);
      const departure = formatTime(bus.departure_time || bus.departure);
      const arrival = formatTime(bus.arrival_time || bus.arrival);
      const type = bus.bus_type || bus.type || "Bus type not supplied";
      addText(card, "div", "bl-recovery-kicker", isDemo ? "DEMO SAMPLE · NOT BOOKABLE" : "DATABASE LISTING · NOT LIVE VERIFIED");
      addText(card, "h3", "bl-recovery-operator", operator);
      addText(card, "div", "bl-recovery-route", source + " → " + destination);
      const times = document.createElement("div");
      times.className = "bl-recovery-times";
      addText(times, "div", "", "Departure · " + departure);
      addText(times, "div", "", "Arrival · " + arrival);
      card.appendChild(times);
      addText(card, "p", "bl-recovery-type", type);
      const footer = document.createElement("div");
      footer.className = "bl-recovery-footer";
      addText(footer, "strong", "bl-recovery-fare", Number.isFinite(fare) ? "₹" + fare.toLocaleString("en-IN") : "Fare not supplied");
      addText(footer, "span", "bl-recovery-seats", bus.available_seats == null ? "Seat count not supplied" : bus.available_seats + " seats reported");
      card.appendChild(footer);
      addText(card, "p", "bl-recovery-disclaimer", isDemo
        ? "Fictional sample data for product preview only. This journey cannot be reserved."
        : "This database record is not a verified live operator offer and cannot be booked through BusLens.");
      results.appendChild(card);
    });
  };

  form.addEventListener("submit", async event => {
    event.preventDefault();
    event.stopImmediatePropagation();

    const source = $("#from")?.value.trim();
    const destination = $("#to")?.value.trim();
    const date = $("#date")?.value;
    const passengerCount = Number($("#travellers")?.value || 1);
    const demo = Boolean($("#blDemoMode")?.checked);

    if (!source || !destination || !date) {
      status("Please enter your departure city, destination and travel date.");
      return;
    }
    if (source.toLocaleLowerCase() === destination.toLocaleLowerCase()) {
      status("Choose two different cities for your journey.");
      $("#to")?.focus();
      return;
    }
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) {
      status("Please choose a valid travel date.");
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    const originalLabel = button?.textContent || "Find my bus";
    if (button) {
      button.disabled = true;
      button.textContent = "Searching…";
    }
    results.innerHTML = '<div class="bl-search-loading">Searching ' + (demo ? "sample" : "available") + ' journeys…</div>';
    status("Searching " + source + " to " + destination + " for " + date + "…");
    const routeText = $("#routeText");
    if (routeText) routeText.textContent = source + " → " + destination + " · " + date;

    try {
      const rows = await searchBuses(source, destination, date, demo);
      const safeRows = (Array.isArray(rows) ? rows : []).filter(bus => {
        const kind = String(bus.data_source || "").trim().toUpperCase();
        return demo ? kind === "DEMO" : kind !== "DEMO";
      }).filter(bus => bus.available_seats == null || Number(bus.available_seats) >= passengerCount);
      render(safeRows, demo, source, destination, date);
      status(demo
        ? "DEMO PREVIEW · " + safeRows.length + " fictional sample listing(s). Not live and not bookable."
        : safeRows.length
          ? safeRows.length + " database listing(s) found. None are confirmed bookable inventory."
          : "No live listings found for this route and date. Turn on Explore BusLens demo preview to see sample journeys.");
      results.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      console.error("BusLens recovery search failed:", error);
      results.replaceChildren();
      const box = document.createElement("div");
      box.className = "bl-empty";
      addText(box, "h3", "", "Search could not connect");
      addText(box, "p", "", error?.message || "Please check your connection and try again.");
      results.appendChild(box);
      status("Search failed. The message above explains the issue.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = originalLabel;
      }
    }
  }, true);

  const style = document.createElement("style");
  style.textContent = `
    .bl-recovery-heading{margin:18px 0 10px}
    .bl-recovery-heading h3{margin:0 0 4px;font-size:20px}
    .bl-recovery-heading p{margin:0;color:var(--muted,#718096);font-size:12px}
    .bl-recovery-card{display:grid;gap:9px}
    .bl-recovery-kicker{font-size:9px;letter-spacing:1px;font-weight:900;color:#a56a25}
    .bl-recovery-operator{margin:0;font-size:18px}
    .bl-recovery-route{font-size:13px;font-weight:800}
    .bl-recovery-times{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px 0;border-top:1px solid var(--line,#e1e8ed);border-bottom:1px solid var(--line,#e1e8ed);font-size:12px}
    .bl-recovery-type,.bl-recovery-disclaimer{margin:0;font-size:11px;color:var(--muted,#718096)}
    .bl-recovery-footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .bl-recovery-fare{font-size:20px}
    .bl-recovery-seats{font-size:10px;color:var(--muted,#718096)}
    .bl-recovery-disclaimer{padding:9px;background:rgba(180,130,50,.08);border-radius:8px;line-height:1.45}
    #searchForm button[type=submit]:disabled{opacity:.7;cursor:wait}
    @media(max-width:420px){.bl-recovery-times{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);
  console.info("BusLens independent recovery search controller loaded.");
})();
