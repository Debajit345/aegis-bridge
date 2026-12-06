export type HttpJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number | null; error: string };

/**
 * Fetches JSON with strict timeout and guaranteed timer cleanup.
 */
export async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 4500
): Promise<HttpJsonResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? `Timeout after ${timeoutMs}ms`
          : err.message
        : "Network error";
    return { ok: false, status: null, error: message };
  } finally {
    clearTimeout(timer);
  }
}
