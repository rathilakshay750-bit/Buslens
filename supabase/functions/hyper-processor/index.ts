
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

// ==========================================
// BUSLENS INVENTORY GATEWAY
// Existing deployed logic — GitHub backup
// ==========================================

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function responseJSON(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

serve(async (req) => {
  // Handle browser preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  // Allow POST requests only
  if (req.method !== "POST") {
    return responseJSON(
      {
        success: false,
        error: "POST method required",
      },
      405,
    );
  }

  try {
    const body = await req.json();

    const source = String(body.source ?? "").trim();
    const destination = String(body.destination ?? "").trim();
    const travelDate = String(body.travelDate ?? "").trim();

    // Required fields validation
    if (!source || !destination || !travelDate) {
      return responseJSON(
        {
          success: false,
          error: "Source, destination and travel date are required",
        },
        400,
      );
    }

    // Source and destination must differ
    if (source.toLowerCase() === destination.toLowerCase()) {
      return responseJSON(
        {
          success: false,
          error: "Source and destination must be different",
        },
        400,
      );
    }

    // City name length validation
    if (source.length > 80 || destination.length > 80) {
      return responseJSON(
        {
          success: false,
          error: "City name is too long",
        },
        400,
      );
    }

    // Date format validation
    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
      return responseJSON(
        {
          success: false,
          error: "Date must use YYYY-MM-DD format",
        },
        400,
      );
    }

    // Validate actual calendar date
    const parsedDate = new Date(`${travelDate}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== travelDate
    ) {
      return responseJSON(
        {
          success: false,
          error: "Invalid travel date",
        },
        400,
      );
    }

    // Gateway response — provider integration not connected yet
    return responseJSON({
      success: true,
      service: "BusLens Inventory Gateway",
      status: "READY_FOR_PROVIDER_INTEGRATION",
      search: {
        source,
        destination,
        travelDate,
      },
      providers: [],
      results: [],
      message:
        "Search request validated. Authorized live inventory providers are not connected yet.",
    });
  } catch {
    // Invalid JSON request
    return responseJSON(
      {
        success: false,
        error: "Invalid JSON request",
      },
      400,
    );
  }
});
