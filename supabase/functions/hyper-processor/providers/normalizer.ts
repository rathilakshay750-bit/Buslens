
import type {
  ProviderBusResult,
  ProviderSearchRequest,
} from "./types.ts";

// ==========================================
// BUSLENS PROVIDER RESPONSE NORMALIZER
// ==========================================

export interface NormalizerOptions {
  isLiveVerified?: boolean;
  isBookable?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !Number.isNaN(Date.parse(value))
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

export function normalizeProviderBus(
  raw: unknown,
  request: ProviderSearchRequest,
  providerId: string,
  providerName: string,
  options: NormalizerOptions = {},
): ProviderBusResult | null {
  if (!isRecord(raw)) return null;

  const tripId = raw.providerTripId;
  const departure = raw.departureTime;
  const arrival = raw.arrivalTime ?? null;

  const fare = raw.fare ?? null;
  const seats = raw.availableSeats ?? null;

  const currency = raw.currency ?? "INR";
  const busType = raw.busType ?? null;
  const isAC = raw.isAC ?? null;

  const bookingUrl = raw.bookingUrl ?? null;
  const lastUpdated = raw.lastUpdated;

  if (!validText(tripId, 150)) return null;
  if (!validDate(departure)) return null;

  if (arrival !== null && !validDate(arrival)) {
    return null;
  }

  if (
    fare !== null &&
    (
      typeof fare !== "number" ||
      !Number.isFinite(fare) ||
      fare < 0
    )
  ) {
    return null;
  }

  if (
    seats !== null &&
    (
      typeof seats !== "number" ||
      !Number.isInteger(seats) ||
      seats < 0
    )
  ) {
    return null;
  }

  if (
    typeof currency !== "string" ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    return null;
  }

  if (busType !== null && !validText(busType, 100)) {
    return null;
  }

  if (isAC !== null && typeof isAC !== "boolean") {
    return null;
  }

  if (
    bookingUrl !== null &&
    (
      typeof bookingUrl !== "string" ||
      !bookingUrl.startsWith("https://")
    )
  ) {
    return null;
  }

  if (!validDate(lastUpdated)) return null;

  const liveVerified = options.isLiveVerified === true;
  const bookable = options.isBookable === true;

  return {
    providerId,
    providerName,
    providerTripId: tripId.trim(),

    source: request.source,
    destination: request.destination,

    departureTime: departure,
    arrivalTime: arrival,

    busType,
    isAC,

    fare,
    currency,

    availableSeats: seats,

    bookingUrl,
    lastUpdated,

    // Never mark a result bookable without live verification.
    isBookable: liveVerified && bookable,
    isLiveVerified: liveVerified,
  };
}
