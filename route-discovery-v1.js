
import {
  getRoutes,
  getOperators
} from "./backend.js?v=13";

/* =========================================
   BUSLENS ROUTE DISCOVERY
   ========================================= */

const CITY_DATA = [
  {
    name: "Delhi",
    aliases: ["delhi", "new delhi"],
    image: "delhi.jpg",
    credit: "https://commons.wikimedia.org/wiki/File:India_Gate_New_Delhi.jpg"
  },
  {
    name: "Jaipur",
    aliases: ["jaipur"],
    image: "jaipur.jpg",
    credit: "https://commons.wikimedia.org/wiki/File:Hawa_Mahal,_Jaipur.jpg"
  },
  {
    name: "Agra",
    aliases: ["agra"],
    image: "agra.jpg",
    credit: "https://commons.wikimedia.org/wiki/File:Taj_Mahal,_Agra,_Uttar_Pradesh.jpg"
  },
  {
    name: "Pune",
    aliases: ["pune"],
    image: "pune.jpg",
    credit: "https://commons.wikimedia.org/wiki/File:Shaniwar_Wada_Pune.jpg"
  },
  {
    name: "Mysuru",
    aliases: ["mysuru", "mysore"],
    image: "mysuru.jpg",
    credit: "https://commons.wikimedia.org/wiki/File:Mysore_palace,_karnataka.jpg"
  },
  {
    name: "Bengaluru",
    aliases: ["bengaluru", "bangalore"],
    image: "bengaluru.jpg",
    credit: "https://commons.wikimedia.org/wiki/File:Bangalore_palace.jpg"
  }
];

function normalizeCity(value) {
  return String(value || "").trim().toLowerCase();
}

function findCity(value) {
  const key = normalizeCity(value);
  return CITY_DATA.find(city => city.aliases.includes(key)) || null;
}

function cityImageUrl(city) {
  return new URL(`./assets/cities/${city.image}`, import.meta.url).href;
}

/* =========================================
   STYLES
   ========================================= */

const style = document.createElement("style");

style.textContent = `
#routeDiscovery [hidden] {
  display:none !important;
}

#routeDiscovery {
  background:var(--surface);
  border:1px solid var(--line);
  border-radius:22px;
  padding:20px;
  margin-top:24px;
}

#routeDiscovery .rd-note {
  color:var(--muted);
  font-size:12px;
  line-height:1.6;
}

#routeDiscovery .rd-tools {
  display:flex;
  gap:10px;
  flex-wrap:wrap;
  margin:18px 0;
}

#routeDiscovery .rd-tools input {
  flex:1;
  min-width:180px;
  padding:12px;
  border:1px solid var(--line);
  border-radius:11px;
  background:var(--surface2);
  color:var(--text);
}

#routeDiscovery .rd-heading {
  margin:26px 0 13px;
  font-size:19px;
}

#routeDiscovery .rd-city-grid,
#routeDiscovery .rd-grid {
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
  gap:16px;
}

/* DESTINATION CARDS */

#routeDiscovery .rd-city-card {
  position:relative;
  height:180px;
  min-width:0;
  overflow:hidden;
  border-radius:16px;
  background:linear-gradient(135deg,#263b55,#527b85);
}

#routeDiscovery .rd-city-card img {
  position:absolute !important;
  inset:0 !important;
  display:block !important;
  width:100% !important;
  height:100% !important;
  max-width:none !important;
  object-fit:cover !important;
  opacity:1 !important;
  visibility:visible !important;
  z-index:1;
}

#routeDiscovery .rd-city-card::after {
  content:"";
  position:absolute;
  inset:0;
  z-index:2;
  background:linear-gradient(
    transparent 35%,
    rgba(0,0,0,.75)
  );
  pointer-events:none;
}

#routeDiscovery .rd-city-name {
  position:absolute;
  z-index:3;
  left:12px;
  right:12px;
  bottom:12px;
  color:#fff;
  font-size:17px;
  font-weight:900;
  text-shadow:0 2px 5px #000;
}

#routeDiscovery .rd-city-credit {
  position:absolute;
  z-index:4;
  top:9px;
  right:9px;
  padding:5px 8px;
  border-radius:7px;
  background:#0009;
  color:white;
  font-size:10px;
  text-decoration:none;
}

/* PREMIUM ROUTE CARDS */

#routeDiscovery .rd-card {
  min-width:0;
  display:grid;
  grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);
  overflow:hidden;
  border:1px solid var(--line);
  border-radius:20px;
  background:var(--surface2);
  box-shadow:0 8px 24px rgba(15,35,65,.08);
  transition:transform .2s ease,box-shadow .2s ease;
}

#routeDiscovery .rd-card:hover {
  transform:translateY(-3px);
  box-shadow:0 14px 30px rgba(15,35,65,.13);
}

#routeDiscovery .rd-photos {
  display:grid;
  grid-template-columns:1fr 1fr;
  min-height:218px;
  position:relative;
  overflow:hidden;
}

#routeDiscovery .rd-photo {
  position:relative;
  min-width:0;
  overflow:hidden;
  background:linear-gradient(135deg,#263b55,#527b85);
}

#routeDiscovery .rd-photo img {
  position:absolute !important;
  inset:0 !important;
  width:100% !important;
  height:100% !important;
  max-width:none !important;
  display:block !important;
  object-fit:cover !important;
  z-index:1;
}

#routeDiscovery .rd-photo-name {
  position:absolute;
  z-index:3;
  bottom:0;
  left:0;
  right:0;
  padding:24px 9px 10px;
  color:white;
  font-size:13px;
  font-weight:900;
  background:linear-gradient(transparent,rgba(0,0,0,.8));
  overflow-wrap:anywhere;
}

#routeDiscovery .rd-photo-credit {
  position:absolute;
  z-index:4;
  top:7px;
  right:7px;
  font-size:9px;
  color:white;
  background:rgba(0,0,0,.6);
  padding:4px 6px;
  border-radius:6px;
  text-decoration:none;
}

#routeDiscovery .rd-arrow {
  position:absolute;
  left:50%;
  top:50%;
  transform:translate(-50%,-50%);
  z-index:5;
  width:32px;
  height:32px;
  display:grid;
  place-items:center;
  border-radius:50%;
  background:white;
  color:#087d60;
  font-size:19px;
  font-weight:900;
  box-shadow:0 2px 12px #0003;
}

#routeDiscovery .rd-card-body {
  display:flex;
  flex-direction:column;
  align-items:flex-start;
  justify-content:center;
  padding:20px;
  min-width:0;
}

#routeDiscovery .rd-card h3 {
  margin:0 0 9px;
  font-size:clamp(16px,2vw,20px);
  line-height:1.3;
  overflow-wrap:anywhere;
}

#routeDiscovery .rd-card p {
  margin:5px 0;
  color:var(--muted);
  font-size:13px;
  line-height:1.55;
}

#routeDiscovery .rd-status {
  display:inline-flex;
  align-items:center;
  margin-top:12px;
  padding:7px 10px;
  border:1px solid var(--line);
  border-radius:20px;
  background:var(--surface);
  color:var(--muted);
  font-size:10px;
  line-height:1.35;
  font-weight:850;
}

#routeDiscovery .rd-use {
  display:flex;
  align-items:center;
  justify-content:center;
  gap:10px;
  width:100%;
  margin-top:16px;
  padding:13px 16px;
  border:0;
  border-radius:12px;
  background:linear-gradient(135deg,#1769e8,#0848b8);
  color:#fff;
  font-weight:900;
  font-size:14px;
  cursor:pointer;
  box-shadow:0 6px 16px rgba(8,72,184,.2);
}

#routeDiscovery .rd-use:hover {
  filter:brightness(1.08);
}

/* OPERATOR CARDS */

#routeDiscovery .rd-operator-card {
  display:block;
  padding:17px;
}

/* EMPTY STATES */

#routeDiscovery .rd-empty {
  color:var(--muted);
  padding:20px;
  text-align:center;
  border:1px dashed var(--line);
  border-radius:14px;
}

/* MOBILE DESIGN */

@media(max-width:480px) {
  #routeDiscovery {
    padding:14px;
  }

  #routeDiscovery .rd-city-grid {
    grid-template-columns:repeat(2,minmax(0,1fr));
    gap:12px;
  }

  #routeDiscovery .rd-grid {
    grid-template-columns:1fr;
  }

  #routeDiscovery .rd-card {
    grid-template-columns:1fr;
  }

  #routeDiscovery .rd-photos {
    min-height:0;
    height:170px;
  }

  #routeDiscovery .rd-card-body {
    padding:16px;
  }

  #routeDiscovery .rd-city-card {
    height:145px;
    border-radius:14px;
  }

  #routeDiscovery .rd-city-name {
    left:9px;
    right:9px;
    bottom:10px;
    font-size:15px;
  }
}

@media(hover:hover) {
  #routeDiscovery .rd-city-card img {
    transition:transform .35s ease;
  }

  #routeDiscovery .rd-city-card:hover img {
    transform:scale(1.06);
  }
}
`;

document.head.appendChild(style);

/* =========================================
   SECTION HTML
   ========================================= */

const section = document.createElement("section");
section.id = "routeDiscovery";
section.className = "container";

section.innerHTML = `
  <h3 class="rd-heading">Popular Destinations</h3>
  <div class="rd-city-grid" id="rdCities"></div>

  <div class="sectionhead">
    <div>
      <h2>Explore Beautiful Routes</h2>
      <p>Discover cities and choose your next journey.</p>
    </div>
    <span class="pill">DISCOVERY V5</span>
  </div>

  <p class="rd-note">
    City photographs are for discovery only.
    Route records do not confirm live buses or bookings.
  </p>

  <div class="rd-tools">
    <input
      id="rdSearch"
      type="search"
      placeholder="Search cities or operators..."
      aria-label="Search cities, routes and operators"
    >

    <button class="primary" id="rdRefresh" type="button">
      Refresh
    </button>
  </div>

  <h3 class="rd-heading">Featured Journeys</h3>
  <div class="rd-grid" id="rdRoutes">
    <div class="rd-empty">Loading routes...</div>
  </div>

  <h3 class="rd-heading">Popular Operators</h3>
  <div class="rd-grid" id="rdOperators">
    <div class="rd-empty">Loading operators...</div>
  </div>

  <p class="rd-note" id="rdUpdated"></p>
`;

const features = document.querySelector("#features");

if (features) {
  features.before(section);
} else {
  document.querySelector("main")?.append(section);
}

/* =========================================
   ELEMENT REFERENCES
   ========================================= */

const cityBox = section.querySelector("#rdCities");
const routeBox = section.querySelector("#rdRoutes");
const operatorBox = section.querySelector("#rdOperators");
const searchInput = section.querySelector("#rdSearch");
const refreshButton = section.querySelector("#rdRefresh");
const updatedLabel = section.querySelector("#rdUpdated");

let routes = [];
let operators = [];

/* =========================================
   CITY CARDS
   ========================================= */

function createCityCard(city) {
  const card = document.createElement("article");
  card.className = "rd-city-card";

  const img = document.createElement("img");
  img.alt = `${city.name} landmark`;
  img.loading = "eager";
  img.decoding = "async";

  img.addEventListener("error", () => {
    img.remove();
  });

  img.src = cityImageUrl(city);

  const name = document.createElement("div");
  name.className = "rd-city-name";
  name.textContent = city.name;

  const credit = document.createElement("a");
  credit.className = "rd-city-credit";
  credit.href = city.credit;
  credit.target = "_blank";
  credit.rel = "noopener noreferrer";
  credit.textContent = "Photo source";

  card.append(img, name, credit);

  return card;
}

function renderCities() {
  const query = searchInput.value.trim().toLowerCase();

  cityBox.replaceChildren();

  const matches = CITY_DATA.filter(city =>
    city.name.toLowerCase().includes(query) ||
    city.aliases.some(alias => alias.includes(query))
  );

  if (!matches.length) {
    showEmpty(cityBox, "No matching cities found.");
    return;
  }

  matches.forEach(city => {
    cityBox.append(createCityCard(city));
  });
}

/* =========================================
   ROUTE PHOTO PANELS
   ========================================= */

function createPhotoPanel(cityName) {
  const panel = document.createElement("div");
  panel.className = "rd-photo";

  const city = findCity(cityName);

  if (city) {
    const img = document.createElement("img");

    img.alt = `${city.name} city landmark`;
    img.loading = "eager";
    img.decoding = "async";

    img.addEventListener("error", () => {
      img.remove();
    });

    img.src = cityImageUrl(city);
    panel.append(img);

    const credit = document.createElement("a");
    credit.className = "rd-photo-credit";
    credit.href = city.credit;
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.textContent = "Photo source";

    panel.append(credit);
  }

  const name = document.createElement("div");
  name.className = "rd-photo-name";
  name.textContent = cityName || "Unknown city";

  panel.append(name);

  return panel;
}

/* =========================================
   EMPTY STATE
   ========================================= */

function showEmpty(box, message) {
  box.replaceChildren();

  const empty = document.createElement("div");
  empty.className = "rd-empty";
  empty.textContent = message;

  box.append(empty);
}

/* =========================================
   PREMIUM ROUTE CARDS
   ========================================= */

function makeRouteCard(route) {
  const source = route.source || "Unknown";
  const destination = route.destination || "Unknown";

  const card = document.createElement("article");
  card.className = "rd-card";

  const photos = document.createElement("div");
  photos.className = "rd-photos";

  photos.append(
    createPhotoPanel(source),
    createPhotoPanel(destination)
  );

  const arrow = document.createElement("div");
  arrow.className = "rd-arrow";
  arrow.textContent = "→";

  photos.append(arrow);

  const body = document.createElement("div");
  body.className = "rd-card-body";

  const heading = document.createElement("h3");
  heading.textContent = `${source} → ${destination}`;

  const detail = document.createElement("p");
  detail.textContent =
    "Discover this city-to-city journey and use it to start your BusLens search.";

  const badge = document.createElement("span");
  badge.className = "rd-status";
  badge.textContent =
    "ROUTE DIRECTORY · LIVE BUS AVAILABILITY NOT CONFIRMED";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "rd-use";
  button.textContent = "Use this route  →";

  button.addEventListener("click", () => {
    useRoute(route);
  });

  body.append(heading, detail, badge, button);
  card.append(photos, body);

  return card;
}

/* =========================================
   OPERATOR CARDS
   ========================================= */

function makeOperatorCard(operator) {
  const card = document.createElement("article");
  card.className = "rd-card rd-operator-card";

  const heading = document.createElement("h3");
  heading.textContent = operator.name || "Unnamed operator";

  const detail = document.createElement("p");
  detail.textContent =
    "Operator directory record. Active services are not confirmed.";

  const status = String(
    operator.verification_status || ""
  ).toLowerCase();

  const badge = document.createElement("span");
  badge.className = "rd-status";

  badge.textContent =
    status === "approved" ? "BUSLENS APPROVED" :
    status === "pending" ? "PENDING REVIEW" :
    status === "rejected" ? "NOT APPROVED" :
    "VERIFICATION STATUS UNKNOWN";

  card.append(heading, detail, badge);

  return card;
}

/* =========================================
   USE ROUTE
   ========================================= */

function useRoute(route) {
  const from = document.querySelector("#from");
  const to = document.querySelector("#to");
  const form = document.querySelector("#searchForm");
  const routeText = document.querySelector("#routeText");

  if (!from || !to || !form) {
    updatedLabel.textContent =
      "Could not find the bus search form.";
    return;
  }

  from.value = route.source || "";
  to.value = route.destination || "";

  if (routeText) {
    routeText.textContent =
      `${from.value} → ${to.value} · Selected from route directory`;
  }

  from.dispatchEvent(new Event("change", { bubbles: true }));
  to.dispatchEvent(new Event("change", { bubbles: true }));

  form.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  from.focus({ preventScroll: true });

  updatedLabel.textContent =
    `Selected ${from.value} → ${to.value}. Choose a date and tap Find my bus.`;
}

/* =========================================
   RENDER DIRECTORY
   ========================================= */

function render() {
  const query = searchInput.value.trim().toLowerCase();

  renderCities();

  const matchingRoutes = routes.filter(route =>
    `${route.source || ""} ${route.destination || ""}`
      .toLowerCase()
      .includes(query)
  );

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
      routeBox.append(makeRouteCard(route));
    });
  }

  operatorBox.replaceChildren();

  if (!matchingOperators.length) {
    showEmpty(operatorBox, "No matching operators found.");
  } else {
    matchingOperators.forEach(operator => {
      operatorBox.append(makeOperatorCard(operator));
    });
  }

  updatedLabel.textContent =
    `Showing ${matchingRoutes.length} route(s) and ` +
    `${matchingOperators.length} operator(s).`;
}

/* =========================================
   LOAD SUPABASE DATA
   ========================================= */

async function loadDirectory() {
  refreshButton.disabled = true;
  refreshButton.textContent = "Loading...";

  showEmpty(routeBox, "Loading routes...");
  showEmpty(operatorBox, "Loading operators...");

  try {
    const results = await Promise.allSettled([
      getRoutes(),
      getOperators()
    ]);

    routes =
      results[0].status === "fulfilled" &&
      Array.isArray(results[0].value)
        ? results[0].value
        : [];

    operators =
      results[1].status === "fulfilled" &&
      Array.isArray(results[1].value)
        ? results[1].value
        : [];

    if (results[0].status === "rejected") {
      console.error("Route directory error:", results[0].reason);
    }

    if (results[1].status === "rejected") {
      console.error("Operator directory error:", results[1].reason);
    }

    render();

    updatedLabel.textContent +=
      " Directory refreshed from BusLens database.";

  } catch (error) {
    console.error("BusLens directory error:", error);

    const detail = error?.message || String(error);

    showEmpty(
      routeBox,
      "Could not load route records: " + detail
    );

    showEmpty(
      operatorBox,
      "Could not load operator records: " + detail
    );

  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh";
  }
}

/* =========================================
   START
   ========================================= */

searchInput.addEventListener("input", render);
refreshButton.addEventListener("click", loadDirectory);

renderCities();
loadDirectory();
