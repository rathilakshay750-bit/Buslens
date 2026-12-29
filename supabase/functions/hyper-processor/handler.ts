
import {
  getRegisteredProviders,
  searchAllProviders,
} from "./providers/registry.ts";

import {
  validateSearchRequest,
} from "./request-validation.ts";

import type { ProviderSearchResponse } from "./providers/types.ts";

const MAX_REQUEST_SIZE = 16 * 1024;

const ALLOWED_ORIGINS = new Set([
  "https://rathilakshay750-bit.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function allowedOrigin(req: Request): boolean {
  const origin = req.headers.get("Origin");
  return !origin || ALLOWED_ORIGINS.has(origin);
}

function corsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get("Origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

function jsonResponse(
  req: Request,
  data: unknown,
  status = 200,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

type BodyReadResult =
  | { success: true; body: unknown }
  | { success: false; error: string; status: number };

async function readLimitedJSON(
  req: Request,
): Promise<BodyReadResult> {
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
        error: "Request body exceeds 16 KB",
        status: 413,
      };
    }
  }

  if (!req.body) {
    return {
      success: false,
      error: "Request body is required",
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
          error: "Request body exceeds 16 KB",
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

function buildDiagnosticSummary(
  registeredCount: number,
  responses: ProviderSearchResponse[],
) {
  const latencies = responses
    .map((provider) => provider.latencyMs)
    .filter(
      (latency): latency is number =>
        typeof latency === "number" &&
        Number.isFinite(latency) &&
        latency >= 0,
    );

  const totalLatencyMs = latencies.reduce(
    (total, latency) => total + latency,
    0,
  );

  const live = responses.filter(
    (provider) =>
      provider.success && provider.status === "LIVE",
  ).length;

  const unavailable = responses.filter(
    (provider) => provider.status === "UNAVAILABLE",
  ).length;

  const errors = responses.filter(
    (provider) => provider.status === "ERROR",
  ).length;

  const diagnosticCounts: Record<string, number> = {};

  for (const provider of responses) {
    const code = provider.diagnosticCode ?? "UNSPECIFIED";

    diagnosticCounts[code] =
      (diagnosticCounts[code] ?? 0) + 1;
  }

  return {
    // Backward compatibility: total means providers checked.
    total: responses.length,
    registered: registeredCount,
    checked: responses.length,
    live,
    unavailable,
    errors,
    latency: {
      measuredProviders: latencies.length,
      totalMs: totalLatencyMs,
      averageMs: latencies.length > 0
        ? Math.round(totalLatencyMs / latencies.length)
        : null,
      maximumMs: latencies.length > 0
        ? Math.max(...latencies)
        : null,
    },
    diagnosticCounts,
  };
}

export async function handleRequest(
  req: Request,
): Promise<Response> {
  if (!allowedOrigin(req)) {
    return jsonResponse(
      req,
      { success: false, error: "Origin not allowed" },
      403,
    );
  }

  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders(req),
    });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      req,
      { success: false, error: "POST method required" },
      405,
    );
  }

  const bodyResult = await readLimitedJSON(req);

  if (!bodyResult.success) {
    return jsonResponse(
      req,
      { success: false, error: bodyResult.error },
      bodyResult.status,
    );
  }

  const validation = validateSearchRequest(bodyResult.body);

  if (!validation.valid) {
    return jsonResponse(
      req,
      { success: false, error: validation.error },
      400,
    );
  }

  try {
    const request = validation.data;
    const registeredProviders = getRegisteredProviders();

    const providerResponses =
      await searchAllProviders(request);

    const diagnosticSummary = buildDiagnosticSummary(
      registeredProviders.length,
      providerResponses,
    );

    const liveProviders = providerResponses.filter(
      (provider) =>
        provider.success && provider.status === "LIVE",
    );

    const failedProviders = providerResponses.filter(
      (provider) =>
        !provider.success || provider.status !== "LIVE",
    );

    const results = liveProviders.flatMap(
      (provider) => provider.results,
    );

    if (registeredProviders.length === 0) {
      return jsonResponse(req, {
        success: true,
        service: "BusLens Inventory Gateway",
        status: "READY_FOR_PROVIDER_INTEGRATION",
        search: request,
        providers: [],
        results: [],
        isBookable: false,
        providerSummary: diagnosticSummary,
        message:
          "Search validated. No authorized live inventory providers are connected.",
      });
    }

    if (providerResponses.length === 0) {
      return jsonResponse(req, {
        success: true,
        service: "BusLens Inventory Gateway",
        status: "READY_FOR_PROVIDER_INTEGRATION",
        search: request,
        providers: [],
        results: [],
        isBookable: false,
        providerSummary: diagnosticSummary,
        message:
          "No authorized live inventory providers are configured yet.",
      });
    }

    let overallStatus: string;
    let message: string;

    if (liveProviders.length === 0) {
      overallStatus = "PROVIDER_SEARCH_FAILED";
      message =
        "No provider returned verified live inventory. Please try again later.";
    } else if (failedProviders.length > 0) {
      overallStatus = "PROVIDER_SEARCH_PARTIAL";
      message =
        "Some providers returned live inventory; others were unavailable. Check each provider status.";
    } else {
      overallStatus = "PROVIDER_SEARCH_COMPLETED";
      message =
        "Provider search completed. Verify each provider's live status before relying on results.";
    }

    return jsonResponse(req, {
      success: true,
      service: "BusLens Inventory Gateway",
      status: overallStatus,
      search: request,
      providers: providerResponses,
      results,
      isBookable: results.some((bus) => bus.isBookable),
      providerSummary: diagnosticSummary,
      message,
    });
  } catch {
    return jsonResponse(
      req,
      {
        success: false,
        error: "Gateway processing error",
      },
      500,
    );
  }
}
