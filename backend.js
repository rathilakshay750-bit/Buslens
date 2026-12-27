
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ==========================================
// BUSLENS V6 - SUPABASE BACKEND
// ==========================================

const SUPABASE_URL =
  "https://uuqgkdyxxiggxkucbsrj.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_rHfWgzfavNFG1WIndC9PKw_FMbwOcbA";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

// ==========================================
// AUTHENTICATION
// ==========================================

export async function signUp(email, password, fullName) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName
      }
    }
  });

  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  const { data, error } =
    await supabase.auth.signInWithPassword({
      email,
      password
    });

  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;
  return data.user;
}

// ==========================================
// BUS OPERATORS
// ==========================================

export async function getOperators() {
  const { data, error } = await supabase
    .from("operators")
    .select("*")
    .order("name");

  if (error) throw error;
  return data || [];
}

// ==========================================
// ROUTES
// ==========================================

export async function getRoutes() {
  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .order("source");

  if (error) throw error;
  return data || [];
}

// ==========================================
// BUS SEARCH
// ==========================================

function getISTDayRange(date) {
  // Expected date format from HTML date input: YYYY-MM-DD

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Invalid travel date format.");
  }

  const [year, month, day] = date.split("-").map(Number);

  // Validate that the date actually exists
  const check = new Date(Date.UTC(year, month - 1, day));

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error("Invalid travel date.");
  }

  // India Standard Time = UTC + 05:30
  // Midnight IST corresponds to 18:30 UTC on the previous day.

  const start = new Date(
    `${date}T00:00:00+05:30`
  );

  const nextDay = new Date(
    `${date}T00:00:00+05:30`
  );

  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  return {
    start: start.toISOString(),
    end: nextDay.toISOString()
  };
}

export async function searchBuses(
  source,
  destination,
  date
) {
  if (!source || !destination || !date) {
    throw new Error(
      "Please enter source, destination and travel date."
    );
  }

  const from = source.trim();
  const to = destination.trim();

  if (!from || !to) {
    throw new Error(
      "Source and destination cannot be empty."
    );
  }

  // Prevent user-entered SQL LIKE wildcard patterns
  if (/[%_]/.test(from) || /[%_]/.test(to)) {
    throw new Error(
      "Please enter valid city names without wildcard characters."
    );
  }

  const { start, end } = getISTDayRange(date);

  const { data, error } = await supabase
    .from("bus_trips")
    .select(`
      id,
      departure_time,
      arrival_time,
      bus_type,
      available_seats,
      fare,
      currency,
      data_source,
      operators(name, logo_url),
      routes!inner(source, destination)
    `)
    .ilike("routes.source", from)
    .ilike("routes.destination", to)
    .gte("departure_time", start)
    .lt("departure_time", end)
    .gt("available_seats", 0)
    .order("departure_time");

  if (error) throw error;

  return data || [];
}

// ==========================================
// SAVED JOURNEYS
// ==========================================

export async function saveJourney(routeId) {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;

  if (!userData.user) {
    throw new Error(
      "Please sign in to save a journey."
    );
  }

  const { data, error } = await supabase
    .from("saved_journeys")
    .insert({
      user_id: userData.user.id,
      route_id: routeId
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function getSavedJourneys() {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;

  if (!userData.user) {
    throw new Error(
      "Please sign in to view saved journeys."
    );
  }

  const { data, error } = await supabase
    .from("saved_journeys")
    .select(`
      id,
      created_at,
      routes(id, source, destination)
    `)
    .order("created_at", {
      ascending: false
    });

  if (error) throw error;

  return data || [];
}

export async function deleteSavedJourney(journeyId) {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;

  if (!userData.user) {
    throw new Error(
      "Please sign in to delete saved journeys."
    );
  }

  const { error } = await supabase
    .from("saved_journeys")
    .delete()
    .eq("id", journeyId);

  if (error) throw error;
}

// ==========================================
// BACKEND STATUS
// ==========================================

export async function testBackendConnection() {
  const { error } = await supabase
    .from("routes")
    .select("id")
    .limit(1);

  if (error) {
    return {
      connected: false,
      message: error.message
    };
  }

  return {
    connected: true,
    message:
      "BusLens Supabase connection successful!"
  };
}
