import { describe, expect, it } from "vitest";
import { resolveApiBaseUrl } from "./api";

describe("resolveApiBaseUrl", () => {
  it("uses the dedicated API when the public web build inherited /api", () => {
    expect(resolveApiBaseUrl("/api", "jarvis.juninnzxtec.com.br", false)).toBe(
      "https://apijarvis.juninnzxtec.com.br/api"
    );
  });

  it("keeps the relative route for the desktop companion proxy", () => {
    expect(resolveApiBaseUrl("/api", "jarvis.juninnzxtec.com.br", true)).toBe("/api");
    expect(resolveApiBaseUrl(undefined, "localhost", true)).toBe("/api");
  });

  it("preserves explicit API URLs and local development defaults", () => {
    expect(resolveApiBaseUrl("http://localhost:3001/api", "localhost", false)).toBe(
      "http://localhost:3001/api"
    );
    expect(resolveApiBaseUrl(undefined, "localhost", false)).toBe("/api");
  });
});

