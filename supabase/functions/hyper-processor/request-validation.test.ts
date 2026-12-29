import { validateSearchRequest } from "./request-validation.ts";

Deno.test("BusLens gateway request validation", async (t) => {
  await t.step("Rejects null request", () => {
    const result = validateSearchRequest(null);
    if (result.valid) throw new Error("Null request was accepted");
  });

  await t.step("Rejects array request", () => {
    const result = validateSearchRequest([]);
    if (result.valid) throw new Error("Array request was accepted");
  });

  await t.step("Rejects missing fields", () => {
    const result = validateSearchRequest({ source: "Delhi" });
    if (result.valid) throw new Error("Incomplete request was accepted");
  });

  await t.step("Rejects non-text fields", () => {
    const result = validateSearchRequest({
      source: 123,
      destination: "Jaipur",
      travelDate: "2026-12-30",
    });
    if (result.valid) throw new Error("Non-text input was accepted");
  });

  await t.step("Rejects empty city names", () => {
    const result = validateSearchRequest({
      source: " ",
      destination: "Jaipur",
      travelDate: "2026-12-30",
    });
    if (result.valid) throw new Error("Empty city name was accepted");
  });

  await t.step("Rejects control characters", () => {
    const result = validateSearchRequest({
      source: "Del\ni",
      destination: "Jaipur",
      travelDate: "2026-12-30",
    });
    if (result.valid) throw new Error("Control character was accepted");
  });

  await t.step("Rejects city names over 80 characters", () => {
    const result = validateSearchRequest({
      source: "D".repeat(81),
      destination: "Jaipur",
      travelDate: "2026-12-30",
    });
    if (result.valid) throw new Error("Overlong city name was accepted");
  });

  await t.step("Rejects identical cities", () => {
    const result = validateSearchRequest({
      source: "New   Delhi",
      destination: " new delhi ",
      travelDate: "2026-12-30",
    });
    if (result.valid) throw new Error("Identical cities were accepted");
  });

  await t.step("Rejects invalid date format", () => {
    const result = validateSearchRequest({
      source: "Delhi",
      destination: "Jaipur",
      travelDate: "30-12-2026",
    });
    if (result.valid) throw new Error("Invalid date format was accepted");
  });

  await t.step("Rejects invalid calendar dates", () => {
    const result = validateSearchRequest({
      source: "Delhi",
      destination: "Jaipur",
      travelDate: "2026-02-30",
    });
    if (result.valid) throw new Error("Invalid calendar date was accepted");
  });

  await t.step("Accepts and normalizes valid requests", () => {
    const result = validateSearchRequest({
      source: "  New   Delhi ",
      destination: " Jaipur ",
      travelDate: "2026-12-30",
    });

    if (!result.valid) throw new Error("Valid request was rejected");

    if (
      result.data.source !== "New Delhi" ||
      result.data.destination !== "Jaipur" ||
      result.data.travelDate !== "2026-12-30"
    ) {
      throw new Error("Valid request was not normalized correctly");
    }
  });
});