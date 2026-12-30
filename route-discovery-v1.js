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
  padding: 20px;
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
  grid-template-columns: repeat(auto-fit,minmax(240px,1fr));
  gap: 16px;
}

#routeDiscovery .rd-card {
  background: var(--surface2);
  border: 1px solid var(--line);
  border-radius: 17px;
  overflow: hidden;
  min-width: 0;
}

#routeDiscovery .rd-photos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  height: 155px;
  position: relative;
  overflow: hidden;
}

#routeDiscovery .rd-photo {
  position: relative;
  min-width: 0;
  overflow: hidden;
  background: linear-gradient(135deg,#263b55,#527b85);
}

#routeDiscovery .rd-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform .35s ease;
}

#routeDiscovery .rd-card:hover .rd-photo img {
  transform: scale(1.05);
}

#routeDiscovery .rd-photo-name {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 24px 9px 10px;
  color: white;
  font-size: 13px;
  font-weight: 850;
  background: linear-gradient(transparent,rgba(0,0,0,.75));
  overflow-wrap: anywhere;
}

#routeDiscovery .rd-photo-credit {
  position: absolute;
  top: 7px;
  right: 7px;
  font-size: 9px;
  color: white;
  background: rgba(0,0,0,.55);
  padding: 4px 6px;
  border-radius: 6px;
  text-decoration: none;
}

#routeDiscovery .rd-photo-placeholder {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255,255,255,.85);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  text-align: center;
  padding: 8px;
}

#routeDiscovery .rd-arrow {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%,-50%);
  z-index: 2;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: white;
  color: #087d60;
  font-size: 19px;
  font-weight: 900;
  box-shadow: 0 2px 12px #0003;
}

#routeDiscovery .rd-card-body {
  padding: 16px;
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

#routeDiscovery .rd-use {
  display: block;
  width: 100%;
  margin-top: 14px;
  padding: 12px;
  border: 0;
  border-radius: 11px;
  background: linear-gradient(135deg,#22d4a0,#0fa878);
  color: #062d21;
  font-weight: 900;
  cursor: pointer;
}

#routeDiscovery .rd-use:hover {
  filter: brightness(1.05);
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

#routeDiscovery .rd-operator-card {
  padding: 17px;
}
`;

document.head.appendChild(style);

const section = document.createElement("section");
section.id = "routeDiscovery";
section.className = "container";

section.innerHTML = `
  <div class="sectionhead">
    <div>
      <h2>Explore Beautiful Routes</h2>
      <p>Discover cities and choose your next journey.</p>
    </div>
    <span class="pill">DISCOVERY V3</span>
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
      aria-label="Search routes and operators"
    >
    <button class="primary" id="rdRefresh" type="button">
      Refresh
    </button>
  </div>

  <h3 class="rd-heading">Explore routes</h3>
  <div class="rd-grid" id="rdRoutes">
    <div class="rd-empty">Loading routes...</div>
  </div>

  <h3 class="rd-heading">Operator directory</h3>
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

const routeBox = document.querySelector("#rdRoutes");
const operatorBox = document.querySelector("#rdOperators");
const searchInput = document.querySelector("#rdSearch");
const refreshButton = document.querySelector("#rdRefresh");
const updatedLabel = document.querySelector("#rdUpdated");

let routes = [];
let operators = [];

// City photographs with source-credit links.
// Discovery images do not indicate live bus availability.
const cityPhotos = {
  "delhi": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/India_Gate_New_Delhi.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:India_Gate_New_Delhi.jpg",
    creditText: "Wikimedia Commons"
  },
  "new delhi": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/India_Gate_New_Delhi.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:India_Gate_New_Delhi.jpg",
    creditText: "Wikimedia Commons"
  },
  "jaipur": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Hawa_Mahal,_Jaipur.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Hawa_Mahal,_Jaipur.jpg",
    creditText: "Wikimedia Commons"
  },
  "agra": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Taj_Mahal,_Agra,_Uttar_Pradesh.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Taj_Mahal,_Agra,_Uttar_Pradesh.jpg",
    creditText: "Wikimedia Commons · Gurtoos"
  },
  "pune": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Shaniwar_Wada_Pune.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Shaniwar_Wada_Pune.jpg",
    creditText: "Wikimedia Commons · Gaur Himanshu"
  },
  "mysuru": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Mysore_palace,_karnataka.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Mysore_palace,_karnataka.jpg",
    creditText: "Wikimedia Commons"
  },
  "mysore": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Mysore_palace,_karnataka.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Mysore_palace,_karnataka.jpg",
    creditText: "Wikimedia Commons"
  },
  "bengaluru": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Bangalore_palace.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Bangalore_palace.jpg",
    creditText: "Wikimedia Commons · SMit224"
  },
  "bangalore": {
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Bangalore_palace.jpg?width=1200",
    credit: "https://commons.wikimedia.org/wiki/File:Bangalore_palace.jpg",
    creditText: "Wikimedia Commons · SMit224"
  }
};

function getCityPhoto(city) {
  const key = String(city || "").trim().toLowerCase();
  return cityPhotos[key] || null;
}

function createPhotoPanel(city) {
  const panel = document.createElement("div");
  panel.className = "rd-photo";

  const photo = getCityPhoto(city);

  if (photo) {
    const img = document.createElement("img");
    img.src = photo.src;
    img.alt = `${city} city landmark`;
    img.loading = "lazy";
    img.decoding = "async";

    img.addEventListener("error", () => {
      img.remove();

      const fallback = document.createElement("div");
      fallback.className = "rd-photo-placeholder";
      fallback.textContent = "CITY PHOTO UNAVAILABLE";
      panel.prepend(fallback);
    });

    panel.append(img);

    const credit = document.createElement("a");
    credit.className = "rd-photo-credit";
    credit.href = photo.credit;
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.textContent = "Photo source";
    credit.title = photo.creditText;
    panel.append(credit);
  } else {
    const fallback = document.createElement("div");
    fallback.className = "rd-photo-placeholder";
    fallback.textContent = "CITY PHOTO COMING SOON";
    panel.append(fallback);
  }

  const name = document.createElement("div");
  name.className = "rd-photo-name";
  name.textContent = city || "Unknown city";
  panel.append(name);

  return panel;
}

function showEmpty(box, message) {
  box.replaceChildren();

  const empty = document.createElement("div");
  empty.className = "rd-empty";
  empty.textContent = message;

  box.append(empty);
}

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
    "Explore this city-to-city journey with BusLens.";

  const badge = document.createElement("span");
  badge.className = "rd-status";
  badge.textContent = "ROUTE RECORD · NOT A LIVE SCHEDULE";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "rd-use";
  button.textContent = "Use this route";

  button.addEventListener("click", () => {
    useRoute(route);
  });

  body.append(heading, detail, badge, button);
  card.append(photos, body);

  return card;
}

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

  form.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  from.focus({ preventScroll: true });

  updatedLabel.textContent =
    `Selected ${from.value} → ${to.value}. Choose a date and tap Find my bus.`;
}

function render() {
  const query = searchInput.value.trim().toLowerCase();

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

searchInput.addEventListener("input", render);
refreshButton.addEventListener("click", loadDirectory);

loadDirectory();