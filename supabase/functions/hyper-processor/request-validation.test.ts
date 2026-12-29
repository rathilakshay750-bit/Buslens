
import type { ProviderSearchRequest } from "./providers/types.ts";

export type SearchValidationResult =
  | {
      valid: true;
      data: ProviderSearchRequest;
    }
  | {
      valid: false;
      error: string;
    };

export function validateSearchRequest(
  body: unknown,
): SearchValidationResult {
  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return {
      valid: false,
      error: "Request body must be a JSON object",
    };
  }

  const input = body as Record<string, unknown>;

  if (
    typeof input.source !== "string" ||
    typeof input.destination !== "string" ||
    typeof input.travelDate !== "string"
  ) {
    return {
      valid: false,
      error: "Source, destination and travel date must be text",
    };
  }

  const source = input.source.trim().replace(/\s+/g, " ");
  const destination = input.destination.trim().replace(/\s+/g, " ");
  const travelDate = input.travelDate.trim();

  if (!source || !destination || !travelDate) {
    return {
      valid: false,
      error: "Source, destination and travel date are required",
    };
  }

  const hasControlCharacters = (value: string) =>
    /[\u0000-\u001F\u007F]/.test(value);

  if (
    hasControlCharacters(source) ||
    hasControlCharacters(destination)
  ) {
    return {
      valid: false,
      error: "City names contain invalid characters",
    };
  }

  if (source.length > 80 || destination.length > 80) {
    return {
      valid: false,
      error: "City name is too long",
    };
  }

  if (
    source.localeCompare(destination, undefined, {
      sensitivity: "accent",
    }) === 0
  ) {
    return {
      valid: false,
      error: "Source and destination must be different",
    };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    return {
      valid: false,
      error: "Date must use YYYY-MM-DD format",
    };
  }

  const parsedDate = new Date(`${travelDate}T00:00:00Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== travelDate
  ) {
    return {
      valid: false,
      error: "Invalid travel date",
    };
  }

  return {
    valid: true,
    data: {
      source,
      destination,
      travelDate,
    },
  };
}
