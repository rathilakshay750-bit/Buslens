
import type {
  ProviderBusResult,
  ProviderSearchRequest,
} from "./types.ts";

// ==========================================
// BUSLENS PROVIDER RESPONSE NORMALIZER
// Strict Validation
// ==========================================

export interface NormalizerOptions {
  isLiveVerified?: boolean;
  isBookable?: boolean;
  allowedBookingHosts?: string[];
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

  const isoPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

  if (!isoPattern.test(value)) return false;

  return !Number.isNaN(Date.parse(value));
}

function validBookingUrl(
  value: unknown,
  allowedHosts: string[],
): value is string {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.username === "" &&
      url.password === "" &&
      allowedHosts.some(
        (host) =>
          url.hostname === host ||
          url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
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
  if (!validTimestamp(departure)) return null;

  if (
    arrival !== null &&
    !validTimestamp(arrival)
  ) {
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

  const allowedHosts =
    options.allowedBookingHosts ?? [];

  if (
    bookingUrl !== null &&
    !validBookingUrl(bookingUrl, allowedHosts)
  ) {
    return null;
  }

  if (!validTimestamp(lastUpdated)) return null;

  const liveVerified =
    options.isLiveVerified === true;

  const bookable =
    liveVerified &&
    options.isBookable === true &&
    bookingUrl !== null;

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

    isBookable: bookable,
    isLiveVerified: liveVerified,
  };
}
