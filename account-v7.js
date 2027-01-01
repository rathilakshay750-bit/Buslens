import {
  signUp,
  signIn,
  signOut,
  getCurrentUser,
  getUserProfile,
  getSavedJourneys,
  getMyBookings,
  deleteSavedJourney
} from "./backend.js?v=14";

// BUSLENS V7 ACCOUNT SYSTEM

const style = document.createElement("style");

style.textContent = `
#blAccount {
  display:none;
  position:fixed;
  inset:0;
  z-index:99999;
  background:rgba(0,0,0,.75);
  align-items:center;
  justify-content:center;
  padding:16px;
}
#blAccount.open { display:flex; }
#blAccount .panel {
  background:var(--card,#fff);
  color:var(--text,#172033);
  padding:24px;
  border-radius:18px;
  width:100%;
  max-width:400px;
  position:relative;
}
#blAccount input {
  display:block;
  box-sizing:border-box;
  width:100%;
  padding:12px;
  margin:8px 0 14px;
  border:1px solid #bbb;
  border-radius:8px;
}
#blAccount button {
  cursor:pointer;
  padding:11px 15px;
  border:0;
  border-radius:8px;
}
#blAccount .primary {
  width:100%;
  background:#2563eb;
  color:white;
  font-weight:bold;
}
#blAccount .message {
  font-size:13px;
  margin-top:12px;
}
`;

document.head.appendChild(style);

const modal = document.createElement("div");
modal.id = "blAccount";

modal.innerHTML = `
<div class="panel">
  <button id="blClose" style="float:right">✕</button>

  <h2>Welcome to BusLens</h2>
  <p>Sign in or create your account.</p>

  <div>
    <button id="blLoginTab">Sign in</button>
    <button id="blSignupTab">Sign up</button>
  </div>

  <form id="blForm">
    <div id="blNameBox" hidden>
      <label>Full name</label>
      <input id="blName" autocomplete="name">
    </div>

    <label>Email address</label>
    <input id="blEmail" type="email" required autocomplete="email">

    <label>Password</label>
    <input id="blPassword" type="password"
      required minlength="6" autocomplete="current-password">

    <button class="primary" id="blSubmit" type="submit">
      Sign in
    </button>
  </form>

  <p class="message" id="blMessage" role="status"></p>
  <div id="blProfile"></div>

  <small>Mobile OTP verification will be added later.</small>
</div>
`;

document.body.appendChild(modal);

let mode = "signin";

function message(text) {
  document.getElementById("blMessage").textContent = text;
}

function setMode(newMode) {
  mode = newMode;

  document.getElementById("blNameBox").hidden =
    mode !== "signup";

  document.getElementById("blName").required =
    mode === "signup";

  document.getElementById("blPassword").autocomplete =
    mode === "signup" ? "new-password" : "current-password";

  document.getElementById("blSubmit").textContent =
    mode === "signup" ? "Create account" : "Sign in";

  message("");
}

document.getElementById("blLoginTab").onclick =
  () => setMode("signin");

document.getElementById("blSignupTab").onclick =
  () => setMode("signup");

document.getElementById("blClose").onclick = () => {
  modal.classList.remove("open");
};

modal.onclick = event => {
  if (event.target === modal) {
    modal.classList.remove("open");
  }
};

document.getElementById("blForm").onsubmit =
  async event => {
    event.preventDefault();

    const email =
      document.getElementById("blEmail").value.trim();

    const password =
      document.getElementById("blPassword").value;

    const fullName =
      document.getElementById("blName").value.trim();

    const submit =
      document.getElementById("blSubmit");

    submit.disabled = true;

    try {
      if (mode === "signup") {
        await signUp(email, password, fullName);

        message(
          "Registration submitted. Check your email if confirmation is required."
        );
      } else {
        await signIn(email, password);

        message("Successfully signed in!");

        await updateAccountButton();

        setTimeout(() => {
          modal.classList.remove("open");
        }, 700);
      }
    } catch (error) {
      message(error.message || "Something went wrong.");
    } finally {
      submit.disabled = false;
    }
  };

async function updateAccountButton() {
  const button =
    document.getElementById("blAccountButton");

  if (!button) return;

  try {
    const user = await getCurrentUser();

    button.textContent =
      user ? "My Account" : "Sign in";

    if (user) {
      document.getElementById("blProfile").innerHTML =
        "<p>Signed in as: " +
        String(user.email || "") +
        "</p><button id='blLogout'>Sign out</button>";

      document.getElementById("blLogout").onclick =
        async () => {
          try {
            await signOut();
            document.getElementById("blProfile").innerHTML = "";
            message("You have signed out.");
            button.textContent = "Sign in";
          } catch (error) {
            message(error.message);
          }
        };
    } else {
      document.getElementById("blProfile").innerHTML = "";
    }
  } catch (error) {
    console.error("Account status error:", error);
  }
}

// ==========================================
// BUSLENS V8 - PREMIUM DASHBOARD FOUNDATION
// ==========================================

const dashboardStyle = document.createElement("style");

dashboardStyle.textContent = `
#blDashboard {
  display:none;
  position:fixed;
  inset:0;
  z-index:99998;
  background:#f3f6fc;
  color:#172033;
  overflow-y:auto;
  padding:20px;
  box-sizing:border-box;
}
#blDashboard.open { display:block; }
#blDashboard .dash-wrap {
  max-width:1100px;
  margin:auto;
}
#blDashboard .dash-header {
  background:#101b35;
  color:white;
  padding:25px;
  border-radius:20px;
  margin-bottom:20px;
}
#blDashboard .dash-layout {
  display:grid;
  grid-template-columns:220px 1fr;
  gap:20px;
}
#blDashboard .dash-nav,
#blDashboard .dash-content {
  background:white;
  padding:20px;
  border-radius:16px;
}
#blDashboard .dash-nav button {
  display:block;
  width:100%;
  text-align:left;
  padding:12px;
  margin:5px 0;
  background:transparent;
  color:#172033;
  border-radius:9px;
}
#blDashboard .dash-nav button.active {
  background:#e8efff;
  color:#2563eb;
}
#blDashboard .dash-content {
  min-height:300px;
}
#blDashboard .dash-close {
  float:right;
  background:#334155;
  color:white;
}
#blDashboard .dash-card {
  background:#f5f7fb;
  border-radius:12px;
  padding:16px;
  margin:10px 0;
}
#blDashboard .dash-bottom {
  display:none;
}
@media(max-width:650px) {
  #blDashboard { padding:12px; }
  #blDashboard .dash-layout {
    grid-template-columns:1fr;
  }
  #blDashboard .dash-nav {
    display:none;
  }
  #blDashboard .dash-bottom {
    display:flex;
    flex-wrap:wrap;
    gap:5px;
    margin-bottom:12px;
  }
  #blDashboard .dash-bottom button {
    flex:1;
    min-width:90px;
    padding:10px 5px;
    background:white;
    border-radius:9px;
  }
}


#blDashboard .bl-account-setting{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap}
#blDashboard .bl-account-setting h3{margin:0 0 5px}
#blDashboard .bl-account-setting p{margin:0;color:#65738a;font-size:12px;line-height:1.5}
#blDashboard .bl-account-setting button{background:#174fc2;color:#fff;font-weight:850}
#blDashboard .bl-setting-soon{font-size:11px;font-weight:800;color:#64748b}
body.dark #blDashboard{background:#091321;color:#edf4ff}
body.dark #blDashboard .dash-nav,body.dark #blDashboard .dash-content{background:#111f33;color:#edf4ff;border:1px solid #2a3b55}
body.dark #blDashboard .dash-card{background:#192a42;color:#edf4ff}
body.dark #blDashboard .dash-card p{color:#a2b1c8}
body.dark #blDashboard .dash-nav button{color:#edf4ff}
body.dark #blDashboard .dash-nav button.active{background:#203b64;color:#a8c7ff}
body.dark #blDashboard .dash-bottom button{background:#192a42;color:#edf4ff}

`;

document.head.appendChild(dashboardStyle);

const dashboard = document.createElement("div");
dashboard.id = "blDashboard";

dashboard.innerHTML = `
<div class="dash-wrap">
  <div class="dash-header">
    <button class="dash-close" id="blDashClose">Close ✕</button>
    <h2>🚌 BusLens</h2>
    <h1>Your travel hub.</h1>
    <p>Everything for your journeys, in one place.</p>
    <p id="blDashWelcome">Welcome to BusLens!</p>
  </div>

  <div class="dash-bottom" id="blDashMobileNav"></div>

  <div class="dash-layout">
    <aside class="dash-nav" id="blDashDesktopNav"></aside>

    <section class="dash-content">
      <div id="blDashContent">
        <h2>My Profile</h2>
        <p>Manage your BusLens account.</p>
      </div>
    </section>
  </div>
</div>
`;

document.body.appendChild(dashboard);

console.log("BusLens V8 dashboard foundation loaded.");

// ==========================================
// BUSLENS V8 - DASHBOARD NAVIGATION
// ==========================================

const blDashSections = [
  ["profile", "👤 My Profile"],
  ["journeys", "🎫 My Journeys"],
  ["saved", "🔖 Saved Journeys"],
  ["recent", "🕘 Recent Searches"],
  ["favourites", "❤️ Favourites"],
  ["notifications", "🔔 Notifications"],
  ["settings", "⚙️ Settings"],
  ["support", "🎧 Help & Support"],
  ["wallet", "💳 Wallet"],
  ["referrals", "🎁 Referrals"]
];

async function blDashRender(section, user) {
  const content = document.getElementById("blDashContent");

  document.querySelectorAll("#blDashDesktopNav button, #blDashMobileNav button")
    .forEach(button => {
      button.classList.toggle("active", button.dataset.section === section);
    });

  const titles = {
    profile: "My Profile",
    journeys: "My Journeys",
    saved: "Saved Journeys",
    recent: "Recent Searches",
    favourites: "Favourite Routes",
    notifications: "Notifications",
    settings: "Settings & Security",
    support: "Help & Support",
    wallet: "BusLens Wallet",
    referrals: "Refer & Earn"
  };

  const descriptions = {
    journeys: "Your booking and travel history will appear here when booking integration is available.",
    saved: "Your saved journeys will appear here.",
    recent: "Your recent bus searches will appear here.",
    favourites: "Save your favourite routes and operators here.",
    notifications: "Journey reminders and account notifications will appear here.",
    settings: "Account security and preferences.",
    support: "Need help with BusLens? Support information will be available here.",
    wallet: "Wallet and payments are planned for a future BusLens release.",
    referrals: "Referral rewards will be introduced in a future release."
  };

  if (section === "profile") {
    content.innerHTML = `
      <h2>My Profile</h2>
      <div class="dash-card">
        <h3>Account Information</h3>
        <p>Email: <span id="blDashEmail"></span></p>
        <p>Full Name: <span id="blDashName">Loading...</span></p>
        <p>Account: Active</p>
      </div>
      <div class="dash-card">
        <h3>Profile Details</h3>
        <p>Manage your personal travel account.</p>
      </div>
    `;

    document.getElementById("blDashEmail").textContent =
      user?.email || "Not available";

    try {
      const profile = await getUserProfile();

      document.getElementById("blDashName").textContent =
        profile?.full_name || "Not added yet";
    } catch (error) {
      document.getElementById("blDashName").textContent =
        "Profile error: " + error.message;
      console.error("Profile loading error:", error.message);
    }

    return;
  }

  if (section === "wallet" || section === "referrals") {
    content.innerHTML = `
      <h2>${titles[section]}</h2>
      <div class="dash-card">
        <p>${descriptions[section]}</p>
        <p><strong>Coming in a future release.</strong></p>
      </div>
    `;
    return;
  }

  // ==========================================
  // MY BOOKINGS — REAL USER BOOKING HISTORY
  // ==========================================

  if (section === "journeys") {
    content.innerHTML = `
      <div class="bl-saved-toolbar">
        <div><h2>My Journeys</h2><p class="bl-saved-count" id="blBookingCount">Loading your booking history…</p></div>
        <button type="button" id="blRefreshBookings">Refresh</button>
      </div>
      <div id="blBookingList" class="bl-saved-list" aria-live="polite"></div>
      <p class="bl-saved-count">Only booking records linked to your signed-in account appear here. Saved routes are separate from confirmed bookings.</p>
    `;

    const list = document.getElementById("blBookingList");
    const count = document.getElementById("blBookingCount");
    const refresh = document.getElementById("blRefreshBookings");

    const loadBookings = async () => {
      refresh.disabled = true;
      refresh.textContent = "Loading…";
      list.innerHTML = '<div class="dash-card">Loading your booking history…</div>';
      try {
        const bookings = await getMyBookings();
        count.textContent = bookings.length === 1 ? "1 booking record" : `${bookings.length} booking records`;
        list.replaceChildren();

        if (!bookings.length) {
          const empty = document.createElement("section");
          empty.className = "bl-saved-empty";
          const heading = document.createElement("h3");
          heading.textContent = "No bookings yet";
          const message = document.createElement("p");
          message.textContent = "When genuine booking integration is enabled and a booking is recorded to your account, it will appear here. Demo listings cannot be booked.";
          empty.append(heading, message);
          list.append(empty);
          return;
        }

        bookings.forEach(booking => {
          const trip = booking.bus_trips || {};
          const route = trip.routes || {};
          const operator = trip.operators || {};
          const card = document.createElement("article");
          card.className = "dash-card";
          const heading = document.createElement("h3");
          heading.textContent = `${route.source || "Unknown"} → ${route.destination || "Unknown"}`;
          const status = document.createElement("p");
          status.textContent = "Booking status: " + String(booking.status || "Unknown").replace(/_/g, " ");
          const details = document.createElement("p");
          details.textContent = `${operator.name || "Operator not specified"} · ${trip.bus_type || "Bus type not specified"} · ${booking.passenger_count || 1} passenger(s)`;
          const schedule = document.createElement("p");
          schedule.textContent = trip.departure_time ? "Departure: " + new Date(trip.departure_time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "Departure not specified";
          const fare = document.createElement("p");
          fare.textContent = "Total: " + (booking.total_amount != null ? booking.total_amount : trip.fare != null ? trip.fare : "Not available") + " " + (trip.currency || "INR");
          const reference = document.createElement("p");
          reference.textContent = booking.provider_reference ? "Provider reference: " + booking.provider_reference : "Booking reference: " + booking.id;
          card.append(heading, status, details, schedule, fare, reference);
          list.append(card);
        });
      } catch (error) {
        count.textContent = "Could not load booking history";
        list.textContent = error.message || "Please sign in and try again.";
      } finally {
        refresh.disabled = false;
        refresh.textContent = "Refresh";
      }
    };

    refresh.addEventListener("click", loadBookings);
    loadBookings();
    return;
  }

  // ==========================================
  // SAVED JOURNEYS V1
  // ==========================================

  if (section === "favourites") {
    content.innerHTML = `
      <div class="bl-saved-toolbar">
        <div><h2>Favourite Routes</h2><p class="bl-saved-count" id="blFavouriteCount">Routes saved on this device.</p></div>
        <button type="button" id="blClearFavourites">Clear all</button>
      </div>
      <div id="blFavouriteList" class="bl-saved-list" aria-live="polite"></div>
      <p class="bl-saved-count">Favourite routes are stored locally in this browser. They are not synced between devices.</p>
    `;

    const list = document.getElementById("blFavouriteList");
    const count = document.getElementById("blFavouriteCount");
    const renderFavourites = () => {
      let favourites = [];
      try {
        const parsed = JSON.parse(localStorage.getItem("buslens_favourite_routes_v1") || "[]");
        favourites = Array.isArray(parsed) ? parsed.slice(0, 30) : [];
      } catch (error) {
        console.warn("Favourite routes could not be read:", error);
      }

      list.innerHTML = "";
      if (count) count.textContent = favourites.length === 1 ? "1 favourite route" : `${favourites.length} favourite routes`;
      if (!favourites.length) {
        const empty = document.createElement("section");
        empty.className = "bl-saved-empty";
        const heading = document.createElement("h3");
        heading.textContent = "No favourite routes yet";
        const message = document.createElement("p");
        message.textContent = "Search for a route and tap Favourite route on a bus listing to add it here.";
        empty.append(heading, message);
        list.appendChild(empty);
        return;
      }

      favourites.forEach((favourite,index) => {
        const card = document.createElement("article");
        card.className = "bl-saved-card";
        const route = document.createElement("h3");
        route.className = "bl-saved-route";
        route.textContent = `${favourite.source || "Unknown"} → ${favourite.destination || "Unknown"}`;
        const date = document.createElement("p");
        date.className = "bl-saved-count";
        const added = new Date(favourite.addedAt);
        date.textContent = Number.isNaN(added.getTime()) ? "Favourite route" : "Added · " + added.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});

        const actions = document.createElement("div");
        actions.className = "bl-saved-actions";
        const useRoute = document.createElement("button");
        useRoute.type = "button";
        useRoute.textContent = "Use this route";
        useRoute.onclick = () => {
          const from = document.querySelector("#fromCity, #from, #source, [name='source']");
          const to = document.querySelector("#toCity, #to, #destination, [name='destination']");
          const searchForm = document.querySelector("#searchForm") || document.querySelector("form");
          if (!from || !to || !searchForm) {
            alert("Open the BusLens search form to reuse this route.");
            return;
          }
          from.value = favourite.source || "";
          to.value = favourite.destination || "";
          from.dispatchEvent(new Event("input", {bubbles:true}));
          to.dispatchEvent(new Event("input", {bubbles:true}));
          dashboard.classList.remove("open");
          searchForm.scrollIntoView({behavior:"smooth",block:"start"});
          const journeyDate = document.querySelector("#journeyDate, #travelDate, #date, [name='journeyDate']");
          if (journeyDate && !journeyDate.value) journeyDate.focus();
        };
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "bl-saved-remove";
        remove.textContent = "Remove favourite";
        remove.onclick = () => {
          favourites.splice(index,1);
          localStorage.setItem("buslens_favourite_routes_v1",JSON.stringify(favourites));
          renderFavourites();
        };
        actions.append(useRoute,remove);
        card.append(route,date,actions);
        list.appendChild(card);
      });
    };

    document.getElementById("blClearFavourites").onclick = () => {
      localStorage.removeItem("buslens_favourite_routes_v1");
      renderFavourites();
    };
    renderFavourites();
    return;
  }

  if (section === "recent") {
    content.innerHTML = `
      <div class="bl-saved-toolbar">
        <div><h2>Recent Searches</h2><p class="bl-saved-count" id="blRecentCount">Your latest searches on this device.</p></div>
        <button type="button" id="blClearRecent">Clear history</button>
      </div>
      <div id="blRecentList" class="bl-saved-list" aria-live="polite">
        <div class="dash-card">Loading recent searches...</div>
      </div>
      <p class="bl-saved-count">Recent searches are stored only in this browser on this device. They are not synced across devices.</p>
    `;

    const list = document.getElementById("blRecentList");
    const count = document.getElementById("blRecentCount");
    const renderRecent = () => {
      let searches = [];
      try {
        const parsed = JSON.parse(localStorage.getItem("buslens_recent_searches_v1") || "[]");
        searches = Array.isArray(parsed) ? parsed.slice(0, 10) : [];
      } catch (error) {
        console.warn("Recent search history could not be read:", error);
      }

      list.innerHTML = "";
      if (count) count.textContent = searches.length === 1 ? "1 recent search" : `${searches.length} recent searches`;

      if (!searches.length) {
        const empty = document.createElement("section");
        empty.className = "bl-saved-empty";
        const heading = document.createElement("h3");
        heading.textContent = "No recent searches yet";
        const message = document.createElement("p");
        message.textContent = "Search for a bus route and your latest searches will appear here on this device.";
        empty.append(heading, message);
        list.appendChild(empty);
        return;
      }

      searches.forEach(search => {
        const card = document.createElement("article");
        card.className = "bl-saved-card";
        const route = document.createElement("h3");
        route.className = "bl-saved-route";
        route.textContent = `${search.source || "Unknown"} → ${search.destination || "Unknown"}`;

        const details = document.createElement("div");
        details.className = "bl-saved-meta";
        const date = document.createElement("span");
        const parsedDate = search.journeyDate ? new Date(search.journeyDate + "T00:00:00") : null;
        date.textContent = parsedDate && !Number.isNaN(parsedDate.getTime())
          ? "Travel date · " + parsedDate.toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"})
          : "Travel date unavailable";
        const mode = document.createElement("span");
        mode.textContent = search.demoMode ? "Demo Mode search · samples only" : "Regular search";
        details.append(date, mode);

        const searchedAt = document.createElement("p");
        searchedAt.className = "bl-saved-count";
        const timestamp = new Date(search.searchedAt);
        searchedAt.textContent = Number.isNaN(timestamp.getTime())
          ? ""
          : "Searched · " + timestamp.toLocaleString("en-IN", {day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});

        const cardActions = document.createElement("div");
        cardActions.className = "bl-saved-actions";
        const searchAgain = document.createElement("button");
        searchAgain.type = "button";
        searchAgain.textContent = "Search this route";
        searchAgain.onclick = () => {
          const from = document.querySelector("#from, #source, #fromCity, [name='source']");
          const to = document.querySelector("#to, #destination, #toCity, [name='destination']");
          const journeyDate = document.querySelector("#journeyDate, #travelDate, #date, [name='journeyDate']");
          if (!from || !to || !journeyDate) {
            alert("Open the BusLens search form to reuse this route.");
            return;
          }
          from.value = search.source || "";
          to.value = search.destination || "";
          journeyDate.value = search.journeyDate || "";
          if (search.demoMode) {
            const demoToggle = document.querySelector("#demoMode, #blDemoMode, [name='demoMode']");
            if (demoToggle) demoToggle.checked = true;
          }
          dashboard.classList.remove("open");
          document.querySelector("form")?.scrollIntoView({behavior:"smooth",block:"start"});
        };
        cardActions.appendChild(searchAgain);
        card.append(route, details, searchedAt, cardActions);
        list.appendChild(card);
      });
    };

    document.getElementById("blClearRecent").onclick = () => {
      localStorage.removeItem("buslens_recent_searches_v1");
      renderRecent();
    };
    renderRecent();
    return;
  }

  if (section === "saved") {
    if (!document.getElementById("blSavedJourneyStyles")) {
      const style = document.createElement("style");
      style.id = "blSavedJourneyStyles";
      style.textContent = `
        .bl-saved-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
        .bl-saved-toolbar h2{margin:0}
        .bl-saved-count{color:var(--muted,#64748b);font-size:13px;margin:5px 0 0}
        .bl-saved-list{display:grid;gap:12px}
        .bl-saved-card{padding:16px;border:1px solid var(--border,#e2e8f0);border-radius:16px;background:var(--card,#fff);min-width:0}
        .bl-saved-route{font-size:17px;font-weight:750;overflow-wrap:anywhere;margin:0 0 12px}
        .bl-saved-meta{display:flex;gap:8px 18px;flex-wrap:wrap;color:var(--muted,#64748b);font-size:13px}
        .bl-saved-actions{display:flex;justify-content:flex-end;margin-top:14px}
        .bl-saved-remove{border:1px solid #dc6b6b;border-radius:10px;padding:8px 13px;background:transparent;color:#b42318;cursor:pointer}
        .bl-saved-remove:disabled{opacity:.6;cursor:wait}
        .bl-saved-empty{text-align:center;padding:26px 16px;border:1px dashed var(--border,#cbd5e1);border-radius:16px}
        .bl-saved-empty h3{margin:0 0 8px}
        .bl-saved-empty p{margin:0;color:var(--muted,#64748b);line-height:1.5}
        @media(max-width:480px){.bl-saved-card{padding:13px}.bl-saved-route{font-size:16px}.bl-saved-actions{justify-content:stretch}.bl-saved-remove{width:100%}}
      `;
      document.head.appendChild(style);
    }

    content.innerHTML = `
      <div class="bl-saved-toolbar">
        <div><h2>Saved Journeys</h2><p class="bl-saved-count" id="blSavedCount">Your favourite routes, all in one place.</p></div>
        <button type="button" id="blRefreshSaved">↻ Refresh</button>
      </div>
      <div id="blSavedList" class="bl-saved-list" aria-live="polite" aria-busy="true">
        <div class="dash-card">Loading your saved journeys...</div>
      </div>
    `;

    const loadSavedJourneys = async () => {
      const list = document.getElementById("blSavedList");
      const count = document.getElementById("blSavedCount");
      const refresh = document.getElementById("blRefreshSaved");
      if (!list) return;

      list.setAttribute("aria-busy", "true");
      list.innerHTML = '<div class="dash-card">Loading your saved journeys...</div>';
      if (refresh) refresh.disabled = true;

      try {
        const journeys = await getSavedJourneys();
        list.innerHTML = "";
        list.setAttribute("aria-busy", "false");
        if (count) count.textContent = journeys.length === 1 ? "1 saved route" : `${journeys.length} saved routes`;

        if (!journeys.length) {
          const empty = document.createElement("section");
          empty.className = "bl-saved-empty";
          const heading = document.createElement("h3");
          heading.textContent = "No saved journeys yet";
          const message = document.createElement("p");
          message.textContent = "Search for a route and select Save Journey on an eligible listing. Your saved routes will appear here.";
          empty.append(heading, message);
          list.appendChild(empty);
          return;
        }

        journeys.forEach(journey => {
          const item = document.createElement("article");
          item.className = "bl-saved-card";
          const route = document.createElement("h3");
          route.className = "bl-saved-route";
          route.textContent = `${journey.routes?.source || "Unknown"} → ${journey.routes?.destination || "Unknown"}`;

          const details = document.createElement("div");
          details.className = "bl-saved-meta";
          const travelDate = document.createElement("span");
          if (journey.journey_date) {
            const date = new Date(journey.journey_date + "T00:00:00");
            travelDate.textContent = Number.isNaN(date.getTime()) ? "Travel date unavailable" : "Travel date · " + date.toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"});
          } else {
            travelDate.textContent = "No travel date selected";
          }

          const savedOn = document.createElement("span");
          if (journey.created_at) {
            const date = new Date(journey.created_at);
            savedOn.textContent = Number.isNaN(date.getTime()) ? "Saved date unavailable" : "Saved · " + date.toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"});
          }
          details.appendChild(travelDate);
          if (savedOn.textContent) details.appendChild(savedOn);

          const actions = document.createElement("div");
          actions.className = "bl-saved-actions";
          const useRoute = document.createElement("button");
          useRoute.type = "button";
          useRoute.textContent = "Search this journey";
          useRoute.onclick = () => {
            const from = document.querySelector("#fromCity, #from, #source, [name='source']");
            const to = document.querySelector("#toCity, #to, #destination, [name='destination']");
            const dateInput = document.querySelector("#journeyDate, #travelDate, #date, [name='journeyDate']");
            const searchForm = document.querySelector("#searchForm") || document.querySelector("form");
            if (!from || !to || !searchForm) {
              alert("Open the BusLens search form to reuse this journey.");
              return;
            }
            from.value = journey.routes?.source || "";
            to.value = journey.routes?.destination || "";
            from.dispatchEvent(new Event("input", {bubbles:true}));
            to.dispatchEvent(new Event("input", {bubbles:true}));
            if (dateInput && journey.journey_date) {
              dateInput.value = journey.journey_date;
              dateInput.dispatchEvent(new Event("change", {bubbles:true}));
            }
            dashboard.classList.remove("open");
            searchForm.scrollIntoView({behavior:"smooth",block:"start"});
          };
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "bl-saved-remove";
          remove.textContent = "Remove saved route";
          remove.setAttribute("aria-label", `Remove ${route.textContent} from saved journeys`);
          remove.onclick = async () => {
            remove.disabled = true;
            remove.textContent = "Removing...";
            try {
              await deleteSavedJourney(journey.id);
              await loadSavedJourneys();
            } catch (error) {
              console.error("Saved journey removal error:", error);
              alert("Could not remove this journey. Please try again.");
              remove.disabled = false;
              remove.textContent = "Remove saved route";
            }
          };

          actions.append(useRoute, remove);
          item.append(route, details, actions);
          list.appendChild(item);
        });
      } catch (error) {
        console.error("Saved journeys loading error:", error);
        list.setAttribute("aria-busy", "false");
        list.textContent = "Could not load saved journeys. Please check your connection and try again.";
        if (count) count.textContent = "Saved routes unavailable";
      } finally {
        if (refresh) refresh.disabled = false;
      }
    };

    document.getElementById("blRefreshSaved").onclick = loadSavedJourneys;
    loadSavedJourneys();
    return;
  }

  if (section === "settings") {
    const isDark = document.body.classList.contains("dark");
    content.innerHTML = `
      <h2>Settings & Preferences</h2>
      <p>Personalise how BusLens looks on this device.</p>
      <div class="dash-card bl-account-setting">
        <div><h3>Appearance</h3><p>Choose the display theme that feels comfortable.</p></div>
        <button type="button" id="blAccountThemeToggle" aria-pressed="${isDark}">
          ${isDark ? "🌙 Dark mode · On" : "☀️ Light mode · On"}
        </button>
      </div>
      <div class="dash-card bl-account-setting">
        <div><h3>Language</h3><p>Language preferences will be available here as BusLens expands.</p></div>
        <span class="bl-setting-soon">Coming soon</span>
      </div>
      <div class="dash-card bl-account-setting">
        <div><h3>Account security</h3><p>Manage your sign-in and account access.</p></div>
        <span class="bl-setting-soon">Account protected</span>
      </div>
    `;
    const themeToggle = document.getElementById("blAccountThemeToggle");
    themeToggle?.addEventListener("click", () => {
      const nextDark = !document.body.classList.contains("dark");
      document.body.classList.toggle("dark", nextDark);
      try { localStorage.setItem("buslens-theme", nextDark ? "dark" : "light"); } catch (error) {}
      themeToggle.textContent = nextDark ? "🌙 Dark mode · On" : "☀️ Light mode · On";
      themeToggle.setAttribute("aria-pressed", String(nextDark));
    });
    return;
  }

  content.innerHTML = `
    <h2>${titles[section]}</h2>
    <div class="dash-card">
      <p>${descriptions[section]}</p>
    </div>
  `;
}

function blDashSetup(user) {
  const desktop = document.getElementById("blDashDesktopNav");
  const mobile = document.getElementById("blDashMobileNav");

  desktop.innerHTML = "";
  mobile.innerHTML = "";

  blDashSections.forEach(([section, label]) => {
    const createButton = () => {
      const button = document.createElement("button");
      button.textContent = label;
      button.dataset.section = section;

      button.onclick = () => blDashRender(section, user);

      return button;
    };

    desktop.appendChild(createButton());
    mobile.appendChild(createButton());
  });

  document.getElementById("blDashWelcome").textContent =
    "Welcome, " + (user?.email || "BusLens traveller");

  blDashRender("profile", user);
}

document.getElementById("blDashClose").onclick = () => {
  dashboard.classList.remove("open");
};

function addAccountButton() {
  if (document.getElementById("blAccountButton")) return;

  const header = document.querySelector(".topbar .nav-actions");

  if (!header) {
    console.error("BusLens navigation actions not found.");
    return;
  }

  const button = document.createElement("button");

  button.id = "blAccountButton";
  button.textContent = "Sign in";

  button.onclick = async () => {
    try {
      const user = await getCurrentUser();

      if (user) {
        blDashSetup(user);
        dashboard.classList.add("open");
      } else {
        setMode("signin");
        modal.classList.add("open");
        await updateAccountButton();
      }
    } catch (error) {
      setMode("signin");
      modal.classList.add("open");
    }
  };

  header.appendChild(button);
}

async function startAccountSystem() {
  addAccountButton();
  await updateAccountButton();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    startAccountSystem
  );
} else {
  startAccountSystem();
}

console.log("BusLens V7 account system loaded.");