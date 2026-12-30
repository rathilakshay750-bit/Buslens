import {
  signUp,
  signIn,
  signOut,
  getCurrentUser,
  getUserProfile,
  getSavedJourneys,
  deleteSavedJourney
} from "./backend.js?v=13";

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
  // SAVED JOURNEYS V1
  // ==========================================

  if (section === "saved") {
    content.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <h2>Saved Journeys</h2>
        <button type="button" id="blRefreshSaved">↻ Refresh</button>
      </div>

      <div class="dash-card" id="blSavedList" aria-live="polite">
        <p>Loading saved journeys...</p>
      </div>
    `;

    const loadSavedJourneys = async () => {
      const list = document.getElementById("blSavedList");
      if (!list) return;

      list.textContent = "Loading saved journeys...";

      try {
        const journeys = await getSavedJourneys();
        list.innerHTML = "";

        if (!journeys.length) {
          list.textContent =
            "You haven't saved any journeys yet. Search for a bus and choose Save Journey to add one here.";
          return;
        }

        journeys.forEach(journey => {
          const item = document.createElement("article");
          item.style.padding = "14px 0";
          item.style.borderBottom = "1px solid #ddd";

          const route = document.createElement("p");
          route.style.fontWeight = "700";
          route.textContent =
            `${journey.routes?.source || "Unknown"} → ${journey.routes?.destination || "Unknown"}`;

          const travelDate = document.createElement("p");
          travelDate.style.margin = "6px 0";

          travelDate.textContent = journey.journey_date
            ? "Journey date: " +
              new Date(journey.journey_date + "T00:00:00").toLocaleDateString(
                "en-IN",
                {
                  day: "numeric",
                  month: "short",
                  year: "numeric"
                }
              )
            : "Journey date not recorded for this saved item.";

          const savedOn = document.createElement("small");
          savedOn.textContent = journey.created_at
            ? "Saved on: " +
              new Date(journey.created_at).toLocaleDateString("en-IN")
            : "";

          const remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "Remove";
          remove.style.marginTop = "9px";

          remove.onclick = async () => {
            remove.disabled = true;
            remove.textContent = "Removing...";

            try {
              await deleteSavedJourney(journey.id);
              await loadSavedJourneys();
            } catch (error) {
              alert("Could not remove this journey. Please try again.");
              remove.disabled = false;
              remove.textContent = "Remove";
            }
          };

          item.append(
            route,
            travelDate,
            savedOn,
            document.createElement("br"),
            remove
          );

          list.appendChild(item);
        });
      } catch (error) {
        console.error("Saved journeys loading error:", error);
        list.textContent =
          "Could not load saved journeys. Please try again.";
      }
    };

    document.getElementById("blRefreshSaved").onclick =
      loadSavedJourneys;

    loadSavedJourneys();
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

  const header = document.querySelector(".topbar .nav");

  if (!header) {
    console.error("BusLens header not found.");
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