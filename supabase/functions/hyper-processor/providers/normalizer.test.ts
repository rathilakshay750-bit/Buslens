
import { normalizeProviderBus } from "./normalizer.ts";

const request = {
  source: "Delhi",
  destination: "Jaipur",
  travelDate: "2026-12-30",
};

const validBus = {
  providerTripId: "TEST-001",
  departureTime: "2026-12-30T08:00:00+05:30",
  arrivalTime: "2026-12-30T14:00:00+05:30",
  fare: 650,
  availableSeats: 12,
  currency: "INR",
  busType: "AC Sleeper",
  isAC: true,
  bookingUrl: "https://example.com/book/TEST-001",
  lastUpdated: "2026-12-29T10:00:00Z",
};

function normalize(
  overrides: Partial<typeof validBus> = {},
  options: {
    allowedBookingHosts?: string[];
    isLiveVerified?: boolean;
    isBookable?: boolean;
  } = {},
) {
  return normalizeProviderBus(
    { ...validBus, ...overrides },
    request,
    "test",
    "Test Provider",
    options,
  );
}

Deno.test("Rejects invalid provider data", () => {
  const result = normalizeProviderBus(
    {},
    request,
    "test",
    "Test Provider",
  );

  if (result !== null) {
    throw new Error("Invalid provider data was accepted");
  }
});

Deno.test("Accepts valid provider data", () => {
  const result = normalize({}, {
    allowedBookingHosts: ["example.com"],
  });

  if (result === null) {
    throw new Error("Valid provider data was rejected");
  }
});

Deno.test("Rejects impossible calendar dates", () => {
  const result = normalize({
    departureTime: "2026-02-30T08:00:00Z",
  });

  if (result !== null) {
    throw new Error("Impossible calendar date was accepted");
  }
});

Deno.test("Rejects invalid months", () => {
  const result = normalize({
    departureTime: "2026-13-01T08:00:00Z",
  });

  if (result !== null) {
    throw new Error("Invalid month was accepted");
  }
});

Deno.test("Rejects invalid clock times", () => {
  const result = normalize({
    departureTime: "2026-12-30T25:00:00Z",
  });

  if (result !== null) {
    throw new Error("Invalid clock time was accepted");
  }
});

Deno.test("Accepts valid leap-day timestamps", () => {
  const result = normalize({
    departureTime: "2028-02-29T08:00:00Z",
  });

  if (result === null) {
    throw new Error("Valid leap-day timestamp was rejected");
  }
});

Deno.test("Rejects invalid timezone offsets", () => {
  const result = normalize({
    departureTime: "2026-12-30T08:00:00+25:00",
  });

  if (result !== null) {
    throw new Error("Invalid timezone offset was accepted");
  }
});

Deno.test("Rejects invalid lastUpdated timestamps", () => {
  const result = normalize({
    lastUpdated: "not-a-timestamp",
  });

  if (result !== null) {
    throw new Error("Invalid lastUpdated timestamp was accepted");
  }
});

Deno.test("Rejects negative fares", () => {
  const result = normalize({ fare: -100 });

  if (result !== null) {
    throw new Error("Negative fare was accepted");
  }
});

Deno.test("Rejects fractional seat counts", () => {
  const result = normalize({ availableSeats: 2.5 });

  if (result !== null) {
    throw new Error("Fractional seat count was accepted");
  }
});

Deno.test("Rejects unapproved booking domains", () => {
  const result = normalize({}, {
    allowedBookingHosts: ["trusted.example"],
  });

  if (result !== null) {
    throw new Error("Unapproved booking domain was accepted");
  }
});

Deno.test("Rejects HTTP booking URLs", () => {
  const result = normalize({
    bookingUrl: "http://example.com/book",
  }, {
    allowedBookingHosts: ["example.com"],
  });

  if (result !== null) {
    throw new Error("HTTP booking URL was accepted");
  }
});

Deno.test("Rejects booking URLs containing credentials", () => {
  const result = normalize({
    bookingUrl: "https://user:password@example.com/book",
  }, {
    allowedBookingHosts: ["example.com"],
  });

  if (result !== null) {
    throw new Error("Booking URL with credentials was accepted");
  }
});

Deno.test("Accepts an approved booking subdomain", () => {
  const result = normalize({
    bookingUrl: "https://tickets.example.com/book",
  }, {
    allowedBookingHosts: ["example.com"],
  });

  if (result === null) {
    throw new Error("Approved booking subdomain was rejected");
  }
});

Deno.test("Does not mark unverified results bookable", () => {
  const result = normalize({}, {
    allowedBookingHosts: ["example.com"],
    isBookable: true,
    isLiveVerified: false,
  });

  if (result === null || result.isBookable) {
    throw new Error("Unverified result was marked bookable");
  }
});

Deno.test("Marks results bookable only when verified and approved", () => {
  const result = normalize({}, {
    allowedBookingHosts: ["example.com"],
    isBookable: true,
    isLiveVerified: true,
  });

  if (result === null || !result.isBookable) {
    throw new Error("Verified approved result was not marked bookable");
  }
});
