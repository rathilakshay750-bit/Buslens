
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

import { handleRequest } from "./handler.ts";
import { registerProvider } from "./providers/registry.ts";

const MAX_REQUEST_SIZE = 16 * 1024;

function createSearchRequest(body: string): Request {
  return new Request("http://localhost/hyper-processor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

function validSearchBody(): string {
  return JSON.stringify({
    source: "Delhi",
    destination: "Jaipur",
    travelDate: "2026-12-30",
  });
}

Deno.test("BusLens gateway HTTP integration tests", async (t) => {
  await t.step("Returns a clear response when no providers are registered", async () => {
    const response = await handleRequest(
      createSearchRequest(validSearchBody()),
    );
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
      "Search validated. No authorized live inventory providers are connected.",
    );
  });

  await t.step("Handles registered but unconfigured providers", async () => {
    registerProvider({
      providerId: "test-unconfigured",
      providerName: "Test Unconfigured Provider",
      isConfigured: () => false,
      search: async () => {
        throw new Error("Search must not run");
      },
    });

    const response = await handleRequest(
      createSearchRequest(validSearchBody()),
    );
    const data = await response.json();

    assertEquals(response.status, 200);
    assertEquals(data.success, true);
    assertEquals(data.status, "READY_FOR_PROVIDER_INTEGRATION");
    assertEquals(data.providers.length, 0);
    assertEquals(data.results.length, 0);
    assertEquals(data.isBookable, false);
    assertEquals(
      data.message,
      "No authorized live inventory providers are configured yet.",
    );
  });

  await t.step("Reports successful live provider searches", async () => {
    registerProvider({
      providerId: "test-live",
      providerName: "Test Live Provider",
      isConfigured: () => true,
      search: async () => ({
        providerId: "test-live",
        providerName: "Test Live Provider",
        success: true,
        status: "LIVE",
        results: [],
      }),
    });

    const response = await handleRequest(
      createSearchRequest(validSearchBody()),
    );
    const data = await response.json();

    assertEquals(response.status, 200);
    assertEquals(data.success, true);
    assertEquals(data.status, "PROVIDER_SEARCH_COMPLETED");
    assertEquals(data.providerSummary.total, 1);
    assertEquals(data.providerSummary.live, 1);
    assertEquals(data.results.length, 0);
    assertEquals(data.isBookable, false);
  });

  await t.step("Reports partial results when a provider is unavailable", async () => {
    registerProvider({
      providerId: "test-unavailable",
      providerName: "Test Unavailable Provider",
      isConfigured: () => true,
      search: async () => ({
        providerId: "test-unavailable",
        providerName: "Test Unavailable Provider",
        success: false,
        status: "UNAVAILABLE",
        results: [],
        error: "Provider temporarily unavailable",
      }),
    });

    const response = await handleRequest(
      createSearchRequest(validSearchBody()),
    );
    const data = await response.json();

    assertEquals(response.status, 200);
    assertEquals(data.success, true);
    assertEquals(data.status, "PROVIDER_SEARCH_PARTIAL");
    assertEquals(data.providerSummary.total, 2);
    assertEquals(data.providerSummary.live, 1);
    assertEquals(data.providerSummary.unavailable, 1);
    assertEquals(data.isBookable, false);
  });

  await t.step("Rejects invalid JSON", async () => {
    const response = await handleRequest(
      createSearchRequest("{invalid-json"),
    );
    const data = await response.json();

    assertEquals(response.status, 400);
    assertEquals(data.success, false);
    assertEquals(data.error, "Invalid JSON request body");
  });

  await t.step("Rejects missing fields", async () => {
    const response = await handleRequest(
      createSearchRequest(JSON.stringify({ source: "Delhi" })),
    );
    const data = await response.json();

    assertEquals(response.status, 400);
    assertEquals(data.success, false);
  });

  await t.step("Rejects oversized request bodies", async () => {
    const body = JSON.stringify({
      source: "Delhi",
      destination: "Jaipur",
      travelDate: "2026-12-30",
      extra: "a".repeat(MAX_REQUEST_SIZE),
    });

    const response = await handleRequest(createSearchRequest(body));
    const data = await response.json();

    assertEquals(response.status, 413);
    assertEquals(data.success, false);
    assertEquals(data.error, "Request body exceeds 16 KB");
  });

  await t.step("Accepts request bodies exactly 16 KB in size", async () => {
    const searchBody: Record<string, string> = {
      source: "Delhi",
      destination: "Jaipur",
      travelDate: "2026-12-30",
      extra: "",
    };

    const baseLength = new TextEncoder().encode(
      JSON.stringify(searchBody),
    ).length;

    searchBody.extra = "a".repeat(MAX_REQUEST_SIZE - baseLength);

    const body = JSON.stringify(searchBody);

    assertEquals(
      new TextEncoder().encode(body).length,
      MAX_REQUEST_SIZE,
    );

    const response = await handleRequest(createSearchRequest(body));

    assertEquals(response.status, 200);
  });

  await t.step("Rejects unsupported methods", async () => {
    const response = await handleRequest(
      new Request("http://localhost/hyper-processor", {
        method: "GET",
      }),
    );
    const data = await response.json();

    assertEquals(response.status, 405);
    assertEquals(data.success, false);
  });

  await t.step("Handles CORS preflight requests", async () => {
    const response = await handleRequest(
      new Request("http://localhost/hyper-processor", {
        method: "OPTIONS",
      }),
    );

    assertEquals(response.status, 200);
    assertEquals(
      response.headers.get("Access-Control-Allow-Methods"),
      "POST, OPTIONS",
    );
  });
});
