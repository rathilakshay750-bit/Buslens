
/**
 * BusLens Gateway — Provider Adapter Types
 *
 * Shared contracts for authorised bus inventory providers.
 * No provider is connected by this file.
 */

export interface ProviderSearchRequest {
  source: string;
  destination: string;
  travelDate: string;
}

export interface ProviderBusResult {
  providerId: string;
  providerName: string;
  providerTripId: string;

  source: string;
  destination: string;

  departureTime: string;
  arrivalTime: string | null;

  busType: string | null;
  isAC: boolean | null;

  fare: number | null;
  currency: string;

  availableSeats: number | null;

  bookingUrl: string | null;
  lastUpdated: string;

  isBookable: boolean;
  isLiveVerified: boolean;
}

export interface ProviderSearchResponse {
  providerId: string;
  providerName: string;

  success: boolean;
  status:
    | "LIVE"
    | "UNAVAILABLE"
    | "NOT_CONFIGURED"
    | "ERROR";

  results: ProviderBusResult[];
  error?: string;
}

export interface BusInventoryProvider {
  readonly providerId: string;
  readonly providerName: string;

  isConfigured(): boolean;

  search(
    request: ProviderSearchRequest,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResponse>;
}
