
import {
  validateSearchRequest,
} from "./request-validation.ts";

Deno.test("BusLens gateway request validation", async (t) => {
  await t.step("Rejects null request", () => {
    const result = validateSearchRequest(null);

    if (result.valid) {
      throw new Error("Null request was accepted");
    }
  });

  await t.step("Rejects array request", () => {
    const result = validateSearchRequest([]);

    if (result.valid) {
      throw new Error("Array request was accepted");
    }
  });

  await t.step("Rejects missing fields", () => {
    const result = validateSearchRequest({
      source: "Delhi",
    });

    if (result.valid) {
      throw new Error("Incomplete request was accepted");
    }
  });

  await t.step("Rejects non-text fields", () => {
    const result = validateSearchRequest({
      source: 123,
      destination: "Jaipur",
      travelDate: "2026-12-30",
    });

    if (result.valid) {
      throw new Error("Non-text input was accepted");
    }
  });

  await t.step("Rejects empty city names", () => {
    const result = validateSearchRequest({
      source: " ",
      destination: "Jaipur",
      travelDate: "2026-12-30",
    });

    if (result.valid) {
      throw new Error("Empty city name was accepted");
    }
  });

  await t.step("Rejects identical cities", () => {
    const result = validateSearchRequest({
      source: "Delhi",
      destination: " delhi ",
      travelDate: "2026-12-30",
    });

    if (result.valid) {
      throw new Error("Identical cities were accepted");
    }
  });

  await t.step("Rejects invalid calendar dates", () => {
    const result = validateSearchRequest({
      source: "Delhi",
      destination: "Jaipur",
      travelDate: "2026-02-30",
    });

    if (result.valid) {
      throw new Error("Invalid calendar date was accepted");
    }
  });

  await t.step("Accepts and trims valid requests", () => {
    const result = validateSearchRequest({
      source: " Delhi ",
      destination: " Jaipur ",
      travelDate: "2026-12-30",
    });

    if (!result.valid) {
      throw new Error("Valid request was rejected");
    }

    if (
      result.data.source !== "Delhi" ||
      result.data.destination !== "Jaipur"
    ) {
      throw new Error("City names were not trimmed");
    }
  });
});
