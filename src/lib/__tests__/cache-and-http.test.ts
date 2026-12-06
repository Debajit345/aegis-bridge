import { afterEach, describe, expect, it, vi } from "vitest";
import { TtlCache } from "../cache";
import { fetchJsonWithTimeout } from "../http";

describe("TtlCache", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns cached values within TTL and expires them afterwards", () => {
    vi.useFakeTimers();
    const cache = new TtlCache<string>({ ttlMs: 1000, maxEntries: 3 });

    cache.set("k1", "v1");
    expect(cache.get("k1")).toBe("v1");

    vi.advanceTimersByTime(1001);
    expect(cache.get("k1")).toBeUndefined();
  });

  it("evicts the least-recently-used entry when maxEntries is exceeded", () => {
    const cache = new TtlCache<number>({ ttlMs: 5000, maxEntries: 2 });
    cache.set("a", 1);
    cache.set("b", 2);
    // Access "a" so "b" becomes least recently used
    expect(cache.get("a")).toBe(1);

    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
  });
});

describe("fetchJsonWithTimeout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns ok: true with parsed JSON for 2xx responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ hello: "world" }), { status: 200 })
      )
    );

    const res = await fetchJsonWithTimeout<{ hello: string }>("https://example.com");
    expect(res).toEqual({ ok: true, data: { hello: "world" } });
  });

  it("returns structured HTTP error when response status is non-OK", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Busy", { status: 502 }))
    );

    const res = await fetchJsonWithTimeout("https://example.com");
    expect(res).toEqual({ ok: false, status: 502, error: "HTTP 502" });
  });
});
