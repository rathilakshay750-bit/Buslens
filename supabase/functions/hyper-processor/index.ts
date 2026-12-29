
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

import {
  getRegisteredProviders,
  searchAllProviders,
} from "./providers/registry.ts";

import type {
  ProviderSearchRequest,
} from "./providers/types.ts";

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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return responseJSON({
      success: false,
      error: "POST method required",
    }, 405);
  }

  try {
    const body = await req.json();

    const source = String(body.source ?? "").trim();
    const destination = String(body.destination ?? "").trim();
    const travelDate = String(body.travelDate ?? "").trim();

    if (!source || !destination || !travelDate) {
      return responseJSON({
        success: false,
        error: "Source, destination and travel date are required",
      }, 400);
    }

    if (source.toLowerCase() === destination.toLowerCase()) {
      return responseJSON({
        success: false,
        error: "Source and destination must be different",
      }, 400);
    }

    if (source.length > 80 || destination.length > 80) {
      return responseJSON({
        success: false,
        error: "City name is too long",
      }, 400);
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
      return responseJSON({
        success: false,
        error: "Date must use YYYY-MM-DD format",
      }, 400);
    }

    const parsedDate = new Date(`${travelDate}T00:00:00Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== travelDate
    ) {
      return responseJSON({
        success: false,
        error: "Invalid travel date",
      }, 400);
    }

    const request: ProviderSearchRequest = {
      source,
      destination,
      travelDate,
    };

    const registeredProviders = getRegisteredProviders();

    if (registeredProviders.length === 0) {
      return responseJSON({
        success: true,
        service: "BusLens Inventory Gateway",
        status: "READY_FOR_PROVIDER_INTEGRATION",
        search: request,
        providers: [],
        results: [],
        message:
          "Search validated. No inventory providers are registered yet.",
      });
    }

    const providerResponses = await searchAllProviders(request);

    const results = providerResponses.flatMap(
      (provider) => provider.results,
    );

    return responseJSON({
      success: true,
      service: "BusLens Inventory Gateway",
      status: "PROVIDER_SEARCH_COMPLETED",
      search: request,
      providers: providerResponses,
      results,
      isBookable: results.some((bus) => bus.isBookable),
      message:
        "Provider search completed. Check each provider's status and verification fields.",
    });
  } catch {
    return responseJSON({
      success: false,
      error: "Invalid request or gateway processing error",
    }, 400);
  }
});
