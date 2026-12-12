export async function api<T>(path: string, init: RequestInit = {}, opts?: { retries?: number }): Promise<T> {
  const isAuthExchange = path.includes("/auth/login") || path.includes("/auth/refresh");
  const token = typeof window !== "undefined" && !isAuthExchange ? sessionStorage.getItem("atlas_access") : null;
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const retries = opts?.retries ?? 0;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(path, { ...init, headers, credentials: "include" });
      if (!response.ok) {
        let message = `Request failed (${response.status}).`;
        try {
          const body = (await response.json()) as { error?: { message?: string } };
          message = body.error?.message ?? message;
        } catch {
          if (response.status >= 500) message = "Catalog API is unavailable. Retrying…";
        }
        // Retry transient proxy / API-down failures from Next rewrites.
        if (attempt < retries && response.status >= 500) {
          lastError = new Error(message);
          await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
          continue;
        }
        throw new Error(message.replace(" Retrying…", " Try refreshing in a moment."));
      }
      return response.json() as Promise<T>;
    } catch (err) {
      const networkError = err instanceof TypeError;
      lastError = err instanceof Error ? err : new Error("Request failed.");
      if (attempt < retries && networkError) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        continue;
      }
      if (networkError) throw new Error("Catalog API is unavailable. Try refreshing in a moment.");
      throw lastError;
    }
  }

  throw lastError ?? new Error("Request failed.");
}
