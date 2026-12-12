export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isAuthExchange = path.includes("/auth/login") || path.includes("/auth/refresh");
  const token = typeof window !== "undefined" && !isAuthExchange ? sessionStorage.getItem("atlas_access") : null;
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(path, { ...init, headers, credentials: "include" });
  if (response.status === 401 && !isAuthExchange) {
    const refreshed = await fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include" });
    if (refreshed.ok) {
      const data = (await refreshed.json()) as { accessToken: string };
      sessionStorage.setItem("atlas_access", data.accessToken);
      headers.set("Authorization", `Bearer ${data.accessToken}`);
      const retry = await fetch(path, { ...init, headers, credentials: "include" });
      if (!retry.ok) throw new Error(await readError(retry));
      return retry.json() as Promise<T>;
    }
  }
  if (!response.ok) throw new Error(await readError(response));
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) return response.json() as Promise<T>;
  return undefined as T;
}

async function readError(response: Response) {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message ?? "Request failed.";
  } catch {
    return "Request failed.";
  }
}
