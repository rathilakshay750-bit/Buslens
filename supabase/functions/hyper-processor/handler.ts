
import {
  getRegisteredProviders,
  searchAllProviders,
} from "./providers/registry.ts";

import {
  validateSearchRequest,
} from "./request-validation.ts";

export async function handleRequest(req: Request): Promise<Response> {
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

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return responseJSON({
      success: false,
      error: "POST method required",
    }, 405);
  }

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return responseJSON({
      success: false,
      error: "Invalid JSON request body",
    }, 400);
  }

  const validation = validateSearchRequest(body);

  if (!validation.valid) {
    return responseJSON({
      success: false,
      error: validation.error,
    }, 400);
  }

  const request = validation.data;

  try {
    const registeredProviders = getRegisteredProviders();

    if (registeredProviders.length === 0) {
      return responseJSON({
        success: true,
        service: "BusLens Inventory Gateway",
        status: "READY_FOR_PROVIDER_INTEGRATION",
        search: request,
        providers: [],
        results: [],
        isBookable: false,
        message:
          "Search validated. No inventory providers are registered yet.",
      });
    }

    const providerResponses = await searchAllProviders(request);

    if (providerResponses.length === 0) {
      return responseJSON({
        success: true,
        service: "BusLens Inventory Gateway",
        status: "READY_FOR_PROVIDER_INTEGRATION",
        search: request,
        providers: [],
        results: [],
        isBookable: false,
        message: "No inventory providers are configured yet.",
      });
    }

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
      error: "Gateway processing error",
    }, 500);
  }
}
