
import {
  registerProvider,
  searchAllProviders,
} from "./registry.ts";

import type {
  BusInventoryProvider,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "./types.ts";

const request: ProviderSearchRequest = {
  source: "Delhi",
  destination: "Jaipur",
  travelDate: "2026-12-30",
};

function makeProvider(
  id: string,
  overrides: Partial<BusInventoryProvider> = {},
): BusInventoryProvider {
  return {
    providerId: id,
    providerName: `Test ${id}`,
    isConfigured: () => true,
    search: async (): Promise<ProviderSearchResponse> => ({
      providerId: id,
      providerName: `Test ${id}`,
      success: true,
      status: "LIVE",
      results: [],
    }),
    ...overrides,
  };
}

Deno.test("BusLens provider registry protections", async (t) => {
  await t.step("Rejects invalid providers", () => {
    let rejected = false;

    try {
      registerProvider({} as BusInventoryProvider);
    } catch {
      rejected = true;
    }

    if (!rejected) {
      throw new Error("Invalid provider was accepted");
    }
  });

  await t.step("Rejects duplicate provider IDs", () => {
    const provider = makeProvider("duplicate-test");

    registerProvider(provider);

    let rejected = false;

    try {
      registerProvider(makeProvider("DUPLICATE-TEST"));
    } catch {
      rejected = true;
    }

    if (!rejected) {
      throw new Error("Duplicate provider was accepted");
    }
  });

  await t.step("Handles configuration check failures", async () => {
    const id = "configuration-error-test";

    registerProvider(
      makeProvider(id, {
        isConfigured: () => {
          throw new Error("Configuration failure");
        },
      }),
    );

    const results = await searchAllProviders(request);
    const result = results.find((item) => item.providerId === id);

    if (!result || result.status !== "ERROR") {
      throw new Error("Configuration failure was not isolated");
    }
  });

  await t.step("Handles provider search failures", async () => {
    const id = "search-error-test";

    registerProvider(
      makeProvider(id, {
        search: async () => {
          throw new Error("Search failure");
        },
      }),
    );

    const results = await searchAllProviders(request);
    const result = results.find((item) => item.providerId === id);

    if (!result || result.status !== "ERROR") {
      throw new Error("Provider search failure was not isolated");
    }
  });

  await t.step("Rejects malformed provider responses", async () => {
    const id = "malformed-response-test";

    registerProvider(
      makeProvider(id, {
        search: async () => ({
          providerId: id,
          providerName: `Test ${id}`,
          success: true,
          status: "LIVE",
          results: null,
        } as unknown as ProviderSearchResponse),
      }),
    );

    const results = await searchAllProviders(request);
    const result = results.find((item) => item.providerId === id);

    if (!result || result.status !== "ERROR") {
      throw new Error("Malformed response was accepted");
    }
  });

  await t.step("Returns successful provider responses", async () => {
    const id = "successful-provider-test";

    registerProvider(makeProvider(id));

    const results = await searchAllProviders(request);
    const result = results.find((item) => item.providerId === id);

    if (!result || !result.success || result.status !== "LIVE") {
      throw new Error("Valid provider response failed");
    }
  });
});
