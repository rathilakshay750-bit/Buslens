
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
  const result = normalizeProviderBus(
    validBus,
    request,
    "test",
    "Test Provider",
    {
      allowedBookingHosts: ["example.com"],
    },
  );

  if (result === null) {
    throw new Error("Valid provider data was rejected");
  }
});

Deno.test("Rejects unapproved booking domains", () => {
  const result = normalizeProviderBus(
    validBus,
    request,
    "test",
    "Test Provider",
    {
      allowedBookingHosts: ["trusted.example"],
    },
  );

  if (result !== null) {
    throw new Error("Unapproved booking domain was accepted");
  }
});

Deno.test("Does not mark unverified results bookable", () => {
  const result = normalizeProviderBus(
    validBus,
    request,
    "test",
    "Test Provider",
    {
      allowedBookingHosts: ["example.com"],
      isBookable: true,
      isLiveVerified: false,
    },
  );

  if (result === null || result.isBookable) {
    throw new Error("Unverified result was marked bookable");
  }
});
