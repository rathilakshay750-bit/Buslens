import {
  signUp,
  signIn,
  signOut,
  getCurrentUser
} from "./backend.js";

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

function addAccountButton() {
  if (document.getElementById("blAccountButton")) return;

  const header =
    document.querySelector("header nav") ||
    document.querySelector("header");

  if (!header) {
    console.error("BusLens header not found.");
    return;
  }

  const button = document.createElement("button");

  button.id = "blAccountButton";
  button.textContent = "Sign in";

  button.onclick = () => {
    setMode("signin");
    modal.classList.add("open");
    updateAccountButton();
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