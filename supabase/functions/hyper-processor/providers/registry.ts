
import type {
  BusInventoryProvider,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "./types.ts";

// ==========================================
// BUSLENS PROVIDER REGISTRY
// Timeout + Failure Isolation
// ==========================================

const providers: BusInventoryProvider[] = [];

const PROVIDER_TIMEOUT_MS = 10_000;

export function registerProvider(
  provider: BusInventoryProvider,
): void {
  const alreadyRegistered = providers.some(
    (item) => item.providerId === provider.providerId,
  );

  if (alreadyRegistered) {
    throw new Error(
      `Provider already registered: ${provider.providerId}`,
    );
  }

  providers.push(provider);
}

export function getRegisteredProviders(): BusInventoryProvider[] {
  return [...providers];
}

async function searchProviderWithTimeout(
  provider: BusInventoryProvider,
  request: ProviderSearchRequest,
): Promise<ProviderSearchResponse> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error("Provider timeout"));
      }, PROVIDER_TIMEOUT_MS);
    });

    return await Promise.race([
      provider.search(request),
      timeoutPromise,
    ]);
  } catch {
    return {
      providerId: provider.providerId,
      providerName: provider.providerName,
      success: false,
      status: "ERROR",
      results: [],
      error: "Provider unavailable or timed out",
    };
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

export async function searchAllProviders(
  request: ProviderSearchRequest,
): Promise<ProviderSearchResponse[]> {
  const configuredProviders = providers.filter(
    (provider) => provider.isConfigured(),
  );

  return Promise.all(
    configuredProviders.map((provider) =>
      searchProviderWithTimeout(provider, request)
    ),
  );
}
