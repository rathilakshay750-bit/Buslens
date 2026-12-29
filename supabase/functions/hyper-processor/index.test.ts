import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

import { handleRequest } from "./handler.ts";
import { registerProvider } from "./providers/registry.ts";

Deno.test("BusLens gateway HTTP integration tests", async (t) => {
  await t.step("Returns a clear response when no providers are registered", async () => {
    const req = new Request("http://localhost/hyper-processor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "Delhi",
        destination: "Jaipur",
        travelDate: "2026-12-30",
      }),
    });

    const response = await handleRequest(req);
    const data = await response.json();

    assertEquals(response.status, 200);
    assertEquals(data.success, true);
    assertEquals(data.status, "READY_FOR_PROVIDER_INTEGRATION");
    assertEquals(data.search.source, "Delhi");
    assertEquals(data.search.destination, "Jaipur");
    assertEquals(data.providers.length, 0);
    assertEquals(data.results.length, 0);
    assertEquals(data.isBookable, false);
    assertEquals(
      data.message,
      "Search validated. No inventory providers are registered yet.",
    );
  });

  await t.step("Handles registered but unconfigured providers", async () => {
    registerProvider({
      providerId: "test-unconfigured",
      providerName: "Test Unconfigured Provider",
      isConfigured: () => false,
      search: async () => {
        throw new Error("Search should not run for an unconfigured provider");
      },
    });

    const req = new Request("http://localhost/hyper-processor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "Delhi",
        destination: "Jaipur",
        travelDate: "2026-12-30",
      }),
    });

    const response = await handleRequest(req);
    const data = await response.json();

    assertEquals(response.status, 200);
    assertEquals(data.success, true);
    assertEquals(data.status, "READY_FOR_PROVIDER_INTEGRATION");
    assertEquals(data.providers.length, 0);
    assertEquals(data.results.length, 0);
    assertEquals(data.isBookable, false);
    assertEquals(
      data.message,
      "No inventory providers are configured yet.",
    );
  });

  await t.step("Rejects invalid JSON", async () => {
    const req = new Request("http://localhost/hyper-processor", {
      method: "POST",
      body: "{invalid-json",
    });

    const response = await handleRequest(req);
    const data = await response.json();

    assertEquals(response.status, 400);
    assertEquals(data.success, false);
    assertEquals(data.error, "Invalid JSON request body");
  });

  await t.step("Rejects missing fields", async () => {
    const req = new Request("http://localhost/hyper-processor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "Delhi",
      }),
    });

    const response = await handleRequest(req);
    const data = await response.json();

    assertEquals(response.status, 400);
    assertEquals(data.success, false);
  });

  await t.step("Rejects unsupported methods", async () => {
    const req = new Request("http://localhost/hyper-processor", {
      method: "GET",
    });

    const response = await handleRequest(req);
    const data = await response.json();

    assertEquals(response.status, 405);
    assertEquals(data.success, false);
  });

  await t.step("Handles CORS preflight requests", async () => {
    const req = new Request("http://localhost/hyper-processor", {
      method: "OPTIONS",
    });

    const response = await handleRequest(req);

    assertEquals(response.status, 200);
    assertEquals(
      response.headers.get("Access-Control-Allow-Methods"),
      "POST, OPTIONS",
    );
  });
});