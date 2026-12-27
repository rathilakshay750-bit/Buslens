
import {
  testBackendConnection,
  searchBuses,
  getRoutes,
  getCurrentUser,
  signIn,
  signUp,
  signOut,
  saveJourney,
  getSavedJourneys
} from "./backend.js";

// ==========================================
// BUSLENS V6 FRONTEND INTEGRATION
// ==========================================

const statusElement = document.querySelector(
  "#buslens-backend-status"
);

function showStatus(message, state = "info") {
  if (!statusElement) {
    console.info(`[BusLens ${state}] ${message}`);
    return;
  }

  statusElement.textContent = message;
  statusElement.dataset.state = state;
  statusElement.setAttribute("role", "status");
}

// ==========================================
// BACKEND CONNECTION CHECK
// ==========================================

export async function checkBackend() {
  showStatus("Checking BusLens backend...");

  try {
    const result = await testBackendConnection();

    showStatus(
      result.message,
      result.connected ? "success" : "error"
    );

    return result;
  } catch (error) {
    showStatus(error.message, "error");

    return {
      connected: false,
      message: error.message
    };
  }
}

// ==========================================
// LOAD ROUTES
// ==========================================

export async function loadRoutes() {
  try {
    const routes = await getRoutes();

    showStatus(
      `Loaded ${routes.length} routes.`,
      "success"
    );

    return routes;
  } catch (error) {
    showStatus(error.message, "error");
    return [];
  }
}

// ==========================================
// SEARCH BUSES
// ==========================================

export async function runBusSearch({
  source,
  destination,
  date
}) {
  showStatus("Searching bus trips...");

  try {
    const trips = await searchBuses(
      source,
      destination,
      date
    );

    showStatus(
      `${trips.length} database result(s) found.`,
      "success"
    );

    return trips;
  } catch (error) {
    showStatus(error.message, "error");
    return [];
  }
}

// ==========================================
// CURRENT USER
// ==========================================

export async function loadSignedInUser() {
  try {
    return await getCurrentUser();
  } catch (error) {
    showStatus(error.message, "error");
    return null;
  }
}

// ==========================================
// CREATE ACCOUNT
// ==========================================

export async function createAccount({
  email,
  password,
  fullName
}) {
  try {
    const result = await signUp(
      email,
      password,
      fullName
    );

    showStatus(
      "Account request completed. Check your email if confirmation is enabled.",
      "success"
    );

    return result;
  } catch (error) {
    showStatus(error.message, "error");
    throw error;
  }
}

// ==========================================
// LOGIN
// ==========================================

export async function loginAccount({
  email,
  password
}) {
  try {
    const result = await signIn(
      email,
      password
    );

    showStatus(
      "Signed in successfully.",
      "success"
    );

    return result;
  } catch (error) {
    showStatus(error.message, "error");
    throw error;
  }
}

// ==========================================
// LOGOUT
// ==========================================

export async function logoutAccount() {
  try {
    await signOut();

    showStatus(
      "Signed out successfully.",
      "success"
    );
  } catch (error) {
    showStatus(error.message, "error");
    throw error;
  }
}

// ==========================================
// SAVE JOURNEY
// ==========================================

export async function addSavedJourney(routeId) {
  try {
    const result = await saveJourney(routeId);

    showStatus(
      "Journey saved successfully.",
      "success"
    );

    return result;
  } catch (error) {
    showStatus(error.message, "error");
    throw error;
  }
}

// ==========================================
// LOAD SAVED JOURNEYS
// ==========================================

export async function loadSavedJourneys() {
  try {
    const journeys = await getSavedJourneys();

    showStatus(
      `Loaded ${journeys.length} saved journeys.`,
      "success"
    );

    return journeys;
  } catch (error) {
    showStatus(error.message, "error");
    return [];
  }
}
