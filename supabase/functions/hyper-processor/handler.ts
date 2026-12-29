import {
  getRegisteredProviders,
  searchAllProviders,
} from "./providers/registry.ts";

import {
  validateSearchRequest,
} from "./request-validation.ts";

const MAX_REQUEST_SIZE = 16 * 1024;

type BodyReadResult =
  | { success: true; body: unknown }
  | { success: false; error: string; status: number };

async function readLimitedJSON(req: Request): Promise<BodyReadResult> {
  const contentLength = req.headers.get("Content-Length");

  if (contentLength !== null) {
    const declaredSize = Number(contentLength);

    if (
      !Number.isSafeInteger(declaredSize) ||
      declaredSize < 0
    ) {
      return {
        success: false,
        error: "Invalid Content-Length header",
        status: 400,
      };
    }

    if (declaredSize > MAX_REQUEST_SIZE) {
      return {
        success: false,
        error: "Request body is too large. Maximum size is 16 KB.",
        status: 413,
      };
    }
  }

  if (!req.body) {
    return {
      success: false,
      error: "Invalid JSON request body",
      status: 400,
    };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalSize += value.byteLength;

      if (totalSize > MAX_REQUEST_SIZE) {
        await reader.cancel();

        return {
          success: false,
          error: "Request body is too large. Maximum size is 16 KB.",
          status: 413,
        };
      }

      chunks.push(value);
    }

    const combined = new Uint8Array(totalSize);
    let offset = 0;

    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const jsonText = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(combined);

    return {
      success: true,
      body: JSON.parse(jsonText),
    };
  } catch {
    return {
      success: false,
      error: "Invalid JSON request body",
      status: 400,
    };
  } finally {
    reader.releaseLock();
  }
}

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

  const bodyResult = await readLimitedJSON(req);

  if (!bodyResult.success) {
    return responseJSON({
      success: false,
      error: bodyResult.error,
    }, bodyResult.status);
  }

  const validation = validateSearchRequest(bodyResult.body);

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