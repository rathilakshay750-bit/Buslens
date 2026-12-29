
import type {
  BusInventoryProvider,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "./types.ts";

// ==========================================
// BUSLENS PROVIDER REGISTRY
// Timeout + AbortSignal + Failure Isolation
// ==========================================

const providers: BusInventoryProvider[] = [];

const PROVIDER_TIMEOUT_MS = 10_000;

function errorResponse(
  provider: BusInventoryProvider,
  message: string,
): ProviderSearchResponse {
  return {
    providerId: provider.providerId,
    providerName: provider.providerName,
    success: false,
    status: "ERROR",
    results: [],
    error: message,
  };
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

// Search one provider with timeout and cancellation support
async function searchProviderWithTimeout(
  provider: BusInventoryProvider,
  request: ProviderSearchRequest,
): Promise<ProviderSearchResponse> {
  const controller = new AbortController();

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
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

    if (
      !response ||
      response.providerId !== provider.providerId ||
      !Array.isArray(response.results) ||
      typeof response.success !== "boolean"
    ) {
      return errorResponse(
        provider,
        "Provider returned an invalid response",
      );
    }

    return response;
  } catch {
    return errorResponse(
      provider,
      "Provider unavailable or timed out",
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
      );
    }
  });

  const responses = await Promise.all(tasks);

  return responses.filter(
    (response): response is ProviderSearchResponse =>
      response !== null,
  );
}
