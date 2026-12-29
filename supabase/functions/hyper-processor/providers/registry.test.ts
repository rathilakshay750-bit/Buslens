
import {
  registerProvider,
  searchAllProviders,
} from "./registry.ts";

import type {
  BusInventoryProvider,
  ProviderBusResult,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "./types.ts";

const request: ProviderSearchRequest = {
  source: "Delhi",
  destination: "Jaipur",
  travelDate: "2026-12-30",
};

function validBus(id: string): ProviderBusResult {
  return {
    providerId: id,
    providerName: `Test ${id}`,
    providerTripId: "TEST-001",
    source: "Delhi",
    destination: "Jaipur",
    departureTime: "2026-12-30T08:00:00+05:30",
    arrivalTime: "2026-12-30T14:00:00+05:30",
    busType: "AC Sleeper",
    isAC: true,
    fare: 650,
    currency: "INR",
    availableSeats: 12,
    bookingUrl: "https://example.com/book/TEST-001",
    lastUpdated: "2026-12-29T10:00:00Z",
    isBookable: false,
    isLiveVerified: false,
  };
}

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

async function expectProviderError(
  id: string,
  bus: ProviderBusResult,
): Promise<void> {
  registerProvider(
    makeProvider(id, {
      search: async () => ({
        providerId: id,
        providerName: `Test ${id}`,
        success: true,
        status: "LIVE",
        results: [bus],
      }),
    }),
  );

  const results = await searchAllProviders(request);
  const result = results.find((item) => item.providerId === id);

  if (!result || result.status !== "ERROR") {
    throw new Error(`Invalid bus data was accepted: ${id}`);
  }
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
    registerProvider(makeProvider("duplicate-test"));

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

  await t.step("Accepts valid provider responses", async () => {
    const id = "successful-provider-test";

    registerProvider(
      makeProvider(id, {
        search: async () => ({
          providerId: id,
          providerName: `Test ${id}`,
          success: true,
          status: "LIVE",
          results: [validBus(id)],
        }),
      }),
    );

    const results = await searchAllProviders(request);
    const result = results.find((item) => item.providerId === id);

    if (
      !result ||
      !result.success ||
      result.status !== "LIVE" ||
      result.results.length !== 1
    ) {
      throw new Error("Valid provider response failed");
    }
  });

  await t.step("Rejects incorrect journey locations", async () => {
    const id = "wrong-route-test";
    const bus = validBus(id);
    bus.destination = "Mumbai";

    await expectProviderError(id, bus);
  });

  await t.step("Rejects negative fares", async () => {
    const id = "negative-fare-test";
    const bus = validBus(id);
    bus.fare = -100;

    await expectProviderError(id, bus);
  });

  await t.step("Rejects invalid seat counts", async () => {
    const id = "invalid-seats-test";
    const bus = validBus(id);
    bus.availableSeats = 1.5;

    await expectProviderError(id, bus);
  });

  await t.step("Rejects invalid currency codes", async () => {
    const id = "invalid-currency-test";
    const bus = validBus(id);
    bus.currency = "RUPEES";

    await expectProviderError(id, bus);
  });

  await t.step("Rejects invalid timestamps", async () => {
    const id = "invalid-time-test";
    const bus = validBus(id);
    bus.departureTime = "tomorrow morning";

    await expectProviderError(id, bus);
  });

  await t.step("Rejects unverified bookable results", async () => {
    const id = "unverified-bookable-test";
    const bus = validBus(id);

    bus.isBookable = true;
    bus.isLiveVerified = false;

    await expectProviderError(id, bus);
  });

  await t.step("Rejects non-HTTPS booking URLs", async () => {
    const id = "unsafe-booking-url-test";
    const bus = validBus(id);
    bus.bookingUrl = "http://example.com/book";

    await expectProviderError(id, bus);
  });

  await t.step("Aborts provider request after timeout", async () => {
    const id = "timeout-abort-test";
    let signalWasAborted = false;

    registerProvider(
      makeProvider(id, {
        search: async (
          _request,
          signal,
        ): Promise<ProviderSearchResponse> => {
          if (!signal) {
            throw new Error("AbortSignal was not provided");
          }

          return await new Promise<ProviderSearchResponse>(
            (_resolve, reject) => {
              signal.addEventListener(
                "abort",
                () => {
                  signalWasAborted = true;
                  reject(new Error("Request aborted"));
                },
                { once: true },
              );
            },
          );
        },
      }),
    );

    const results = await searchAllProviders(request);
    const result = results.find((item) => item.providerId === id);

    if (!result || result.status !== "ERROR") {
      throw new Error("Timed-out provider did not return an error");
    }

    if (!signalWasAborted) {
      throw new Error("Provider request was not aborted");
    }
  });
});
