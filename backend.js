import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ==========================================
// BUSLENS V10 - COMPLETE SUPABASE BACKEND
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
    email: email.trim(),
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
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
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

  return data.user ?? null;
}

// ==========================================
// USER PROFILE
// ==========================================

export async function getUserProfile() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const fullName =
    user.user_metadata?.full_name?.trim() || null;

  const email = user.email || null;

  const { data: profile, error: readError } =
    await supabase
      .from("profiles")
      .select("id, full_name, email, created_at")
      .eq("id", user.id)
      .maybeSingle();

  if (readError) {
    throw new Error(
      "Could not read your profile: " + readError.message
    );
  }

  if (profile) {
    const updates = {};

    if (!profile.full_name && fullName) {
      updates.full_name = fullName;
    }

    if (!profile.email && email) {
      updates.email = email;
    }

    if (Object.keys(updates).length > 0) {
      const { data, error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user.id)
        .select()
        .single();

      if (error) {
        throw new Error(
          "Could not update your profile: " + error.message
        );
      }

      return data;
    }

    return profile;
  }

  const { data: newProfile, error: insertError } =
    await supabase
      .from("profiles")
      .insert({
        id: user.id,
        full_name: fullName,
        email: email
      })
      .select()
      .single();

  if (insertError) {
    throw new Error(
      "Could not create your profile: " + insertError.message
    );
  }

  return newProfile;
}

// ==========================================
// BUS OPERATORS
// ==========================================

export async function getOperators() {
  // Public directory needs only display fields; keep contact and evidence data private.
  const { data, error } = await supabase
    .from("operators")
    .select("id, name, logo_url, verification_status")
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
// IST DATE RANGE
// ==========================================

function getISTDayRange(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Invalid journey date.");
  }

  const [year, month, day] = date.split("-").map(Number);

  const check = new Date(Date.UTC(year, month - 1, day));

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error("Invalid journey date.");
  }

  const start = new Date(`${date}T00:00:00+05:30`);

  const nextDay = new Date(start);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  return {
    start: start.toISOString(),
    end: nextDay.toISOString()
  };
}

// ==========================================
// BUS SEARCH
// ==========================================

export async function searchBuses(source, destination, date, includeDemo = false) {
  if (!source || !destination || !date) {
    throw new Error(
      "Please enter source, destination and journey date."
    );
  }

  const from = source.trim();
  const to = destination.trim();

  if (!from || !to || from.toLowerCase() === to.toLowerCase()) {
    throw new Error(
      "Please enter two different valid cities."
    );
  }

  if (/[%_]/.test(from) || /[%_]/.test(to)) {
    throw new Error("Please enter valid city names.");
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
      source_trip_id,
      last_updated,
      operators (name, logo_url),
      routes!inner (id, source, destination)
    `)
    .ilike("routes.source", from)
    .ilike("routes.destination", to)
    .gte("departure_time", start)
    .lt("departure_time", end)
    .gt("available_seats", 0)
    .order("departure_time", {
      ascending: true
    });

  if (error) {
    console.error("BusLens search error:", error);
    throw error;
  }

  const results = (data || []).filter(bus => {
    const sourceType = String(
      bus.data_source || ""
    ).trim().toUpperCase();

    return includeDemo
      ? sourceType === "DEMO"
      : sourceType !== "DEMO";
  });

  return results;
}

// ==========================================
// MY BOOKINGS (READ-ONLY USER BOOKING HISTORY)
// ==========================================

export async function getMyBookings() {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Please sign in to view your bookings.");

  // RLS on bookings enforces user_id = auth.uid(); this query also scopes to the signed-in user.
  const { data, error } = await supabase
    .from("bookings")
    .select(`
      id,
      trip_id,
      passenger_count,
      total_amount,
      status,
      provider_reference,
      created_at,
      bus_trips (
        departure_time,
        arrival_time,
        bus_type,
        fare,
        currency,
        data_source,
        operators (name),
        routes (source, destination)
      )
    `)
    .eq("user_id", userData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

// ==========================================
// SAVED JOURNEYS
// ==========================================

export async function saveJourney(routeId, journeyDate = null) {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;

  if (!userData.user) {
    throw new Error("Please sign in to save a journey.");
  }

  if (
    journeyDate &&
    !/^\d{4}-\d{2}-\d{2}$/.test(journeyDate)
  ) {
    throw new Error("Please select a valid journey date.");
  }

  if (journeyDate) {
    const parsedDate = new Date(journeyDate + "T00:00:00Z");
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== journeyDate) {
      throw new Error("Please select a valid calendar date.");
    }
  }

  // Prevent the same user saving an identical route/date more than once.
  let duplicateQuery = supabase
    .from("saved_journeys")
    .select("id")
    .eq("user_id", userData.user.id)
    .eq("route_id", routeId);

  duplicateQuery = journeyDate
    ? duplicateQuery.eq("journey_date", journeyDate)
    : duplicateQuery.is("journey_date", null);

  const { data: existing, error: duplicateError } =
    await duplicateQuery.maybeSingle();

  if (duplicateError) throw duplicateError;
  if (existing) {
    return { ...existing, alreadySaved: true };
  }

  const { data, error } = await supabase
    .from("saved_journeys")
    .insert({
      user_id: userData.user.id,
      route_id: routeId,
      journey_date: journeyDate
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
    throw new Error("Please sign in to view saved journeys.");
  }

  const { data, error } = await supabase
    .from("saved_journeys")
    .select(`
      id,
      created_at,
      journey_date,
      routes (
        id,
        source,
        destination
      )
    `)
    .eq("user_id", userData.user.id)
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
    throw new Error("Please sign in to delete a journey.");
  }

  const { error } = await supabase
    .from("saved_journeys")
    .delete()
    .eq("id", journeyId)
    .eq("user_id", userData.user.id);

  if (error) throw error;
}

// ==========================================
// BACKEND CONNECTION CHECK
// ==========================================

export async function testBackendConnection() {
  try {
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
      message: "BusLens Supabase connection successful!"
    };

  } catch (error) {
    return {
      connected: false,
      message: error.message || "Connection failed."
    };
  }
}

console.log("BusLens V10 Supabase backend loaded.");

// ==========================================
// BUSLENS EDGE FUNCTION GATEWAY
// ==========================================

export async function validateInventorySearch(
  source,
  destination,
  travelDate
) {
  const { data, error } = await supabase.functions.invoke(
    "hyper-processor",
    {
      body: {
        source,
        destination,
        travelDate
      }
    }
  );

  if (error) {
    throw new Error(
      error.message || "Inventory gateway request failed"
    );
  }

  if (!data || !data.success) {
    throw new Error(
      data?.error || "Inventory gateway rejected the request"
    );
  }

  return data;
}