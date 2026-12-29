
import type {
  BusInventoryProvider,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "./types.ts";

// ==========================================
// BUSLENS PROVIDER REGISTRY
// ==========================================

const providers: BusInventoryProvider[] = [];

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

export async function searchAllProviders(
  request: ProviderSearchRequest,
): Promise<ProviderSearchResponse[]> {
  const configuredProviders = providers.filter(
    (provider) => provider.isConfigured(),
  );

  const responses = await Promise.allSettled(
    configuredProviders.map((provider) => provider.search(request)),
  );

  return responses.map((response, index) => {
    if (response.status === "fulfilled") {
      return response.value;
    }

    const provider = configuredProviders[index];

    return {
      providerId: provider.providerId,
      providerName: provider.providerName,
      success: false,
      status: "ERROR",
      results: [],
      error: "Provider search failed",
    };
  });
}
