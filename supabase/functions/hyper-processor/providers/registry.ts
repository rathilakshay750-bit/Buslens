
import type {
  BusInventoryProvider,
  ProviderBusResult,
  ProviderDiagnosticCode,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "./types.ts";

// ==========================================
// BUSLENS PROVIDER REGISTRY
// Strict Validation + Diagnostics
// Timeout + AbortSignal + Failure Isolation
// ==========================================

const providers: BusInventoryProvider[] = [];

const PROVIDER_TIMEOUT_MS = 10_000;

const VALID_STATUSES = [
  "LIVE",
  "UNAVAILABLE",
  "NOT_CONFIGURED",
  "ERROR",
] as const;

function errorResponse(
  provider: BusInventoryProvider,
  message: string,
  diagnosticCode: ProviderDiagnosticCode,
  latencyMs = 0,
): ProviderSearchResponse {
  return {
    providerId: provider.providerId,
    providerName: provider.providerName,
    success: false,
    status: "ERROR",
    results: [],
    error: message,
    diagnosticCode,
    latencyMs,
  };
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validText(
  value: unknown,
  maxLength = 200,
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

function validTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;

  const pattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

  return pattern.test(value) &&
    !Number.isNaN(Date.parse(value));
}

function validBookingUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

function validBusResult(
  value: unknown,
  request: ProviderSearchRequest,
  provider: BusInventoryProvider,
): value is ProviderBusResult {
  if (!isRecord(value)) return false;

  if (
    value.providerId !== provider.providerId ||
    value.providerName !== provider.providerName ||
    !validText(value.providerTripId, 150)
  ) {
    return false;
  }

  if (
    !validText(value.source, 150) ||
    !validText(value.destination, 150) ||
    value.source.trim().toLowerCase() !==
      request.source.trim().toLowerCase() ||
    value.destination.trim().toLowerCase() !==
      request.destination.trim().toLowerCase()
  ) {
    return false;
  }

  if (!validTimestamp(value.departureTime)) {
    return false;
  }

  if (
    value.arrivalTime !== null &&
    !validTimestamp(value.arrivalTime)
  ) {
    return false;
  }

  if (
    value.busType !== null &&
    !validText(value.busType, 100)
  ) {
    return false;
  }

  if (
    value.isAC !== null &&
    typeof value.isAC !== "boolean"
  ) {
    return false;
  }

  if (
    value.fare !== null &&
    (
      typeof value.fare !== "number" ||
      !Number.isFinite(value.fare) ||
      value.fare < 0
    )
  ) {
    return false;
  }

  if (
    value.availableSeats !== null &&
    (
      typeof value.availableSeats !== "number" ||
      !Number.isInteger(value.availableSeats) ||
      value.availableSeats < 0
    )
  ) {
    return false;
  }

  if (
    typeof value.currency !== "string" ||
    !/^[A-Z]{3}$/.test(value.currency)
  ) {
    return false;
  }

  if (
    value.bookingUrl !== null &&
    !validBookingUrl(value.bookingUrl)
  ) {
    return false;
  }

  if (!validTimestamp(value.lastUpdated)) {
    return false;
  }

  if (
    typeof value.isBookable !== "boolean" ||
    typeof value.isLiveVerified !== "boolean"
  ) {
    return false;
  }

  if (
    value.isBookable &&
    (
      !value.isLiveVerified ||
      value.bookingUrl === null
    )
  ) {
    return false;
  }

  return true;
}

function validProviderResponse(
  value: unknown,
  request: ProviderSearchRequest,
  provider: BusInventoryProvider,
): value is ProviderSearchResponse {
  if (!isRecord(value)) return false;

  if (
    value.providerId !== provider.providerId ||
    value.providerName !== provider.providerName ||
    typeof value.success !== "boolean" ||
    !VALID_STATUSES.includes(
      value.status as typeof VALID_STATUSES[number],
    ) ||
    !Array.isArray(value.results)
  ) {
    return false;
  }

  if (
    value.error !== undefined &&
    !validText(value.error, 500)
  ) {
    return false;
  }

  if (
    value.success &&
    (
      value.status !== "LIVE" ||
      value.error !== undefined
    )
  ) {
    return false;
  }

  if (
    !value.success &&
    (
      value.status === "LIVE" ||
      value.results.length > 0
    )
  ) {
    return false;
  }

  return value.results.every((result) =>
    validBusResult(result, request, provider)
  );
}

function diagnosticForStatus(
  status: ProviderSearchResponse["status"],
): ProviderDiagnosticCode {
  switch (status) {
    case "LIVE":
      return "OK";
    case "UNAVAILABLE":
      return "PROVIDER_UNAVAILABLE";
    case "NOT_CONFIGURED":
      return "NOT_CONFIGURED";
    case "ERROR":
      return "PROVIDER_ERROR";
  }
}

// Register a provider safely
export function registerProvider(
  provider: BusInventoryProvider,
): void {
  if (
    !provider ||
    typeof provider.providerId !== "string" ||
    !provider.providerId.trim() ||
    typeof provider.providerName !== "string" ||
    !provider.providerName.trim() ||
    typeof provider.isConfigured !== "function" ||
    typeof provider.search !== "function"
  ) {
    throw new Error("Invalid inventory provider");
  }

  const alreadyRegistered = providers.some(
    (item) =>
      item.providerId.toLowerCase() ===
      provider.providerId.toLowerCase(),
  );

  if (alreadyRegistered) {
    throw new Error(
      `Provider already registered: ${provider.providerId}`,
    );
  }

  providers.push(provider);
}

// Return registered providers
export function getRegisteredProviders(): BusInventoryProvider[] {
  return [...providers];
}

// Search one provider with timeout and strict validation
async function searchProviderWithTimeout(
  provider: BusInventoryProvider,
  request: ProviderSearchRequest,
): Promise<ProviderSearchResponse> {
  const controller = new AbortController();
  const startedAt = performance.now();

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error("Provider timeout"));
      }, PROVIDER_TIMEOUT_MS);
    });

    const searchPromise = Promise.resolve().then(
      () => provider.search(request, controller.signal),
    );

    const response = await Promise.race([
      searchPromise,
      timeoutPromise,
    ]);

    const latencyMs = Math.round(
      performance.now() - startedAt,
    );

    if (!validProviderResponse(response, request, provider)) {
      return errorResponse(
        provider,
        "Provider returned an invalid response",
        "INVALID_RESPONSE",
        latencyMs,
      );
    }

    return {
      ...response,
      latencyMs,
      diagnosticCode: diagnosticForStatus(response.status),
    };
  } catch {
    const latencyMs = Math.round(
      performance.now() - startedAt,
    );

    if (timedOut) {
      return errorResponse(
        provider,
        "Provider search timed out",
        "TIMEOUT",
        latencyMs,
      );
    }

    return errorResponse(
      provider,
      "Provider search failed",
      "PROVIDER_ERROR",
      latencyMs,
    );
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

// Search all configured providers independently
export async function searchAllProviders(
  request: ProviderSearchRequest,
): Promise<ProviderSearchResponse[]> {
  const tasks = providers.map(async (provider) => {
    try {
      if (!provider.isConfigured()) {
        return null;
      }

      return await searchProviderWithTimeout(
        provider,
        request,
      );
    } catch {
      return errorResponse(
        provider,
        "Provider configuration check failed",
        "CONFIGURATION_CHECK_FAILED",
      );
    }
  });

  const responses = await Promise.all(tasks);

  return responses.filter(
    (response): response is ProviderSearchResponse =>
      response !== null,
  );
}
