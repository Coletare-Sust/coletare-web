import { getApiUrl } from "@/config/api";

export const AUTHORIZATION_EXPIRED_EVENT = "coletare:authorization-expired";
export const CITY_INACTIVE_EVENT = "coletare:city-inactive";

/** `code` do 403 que o backend devolve a quem é de um município inativo. */
const CITY_INACTIVE_CODE = "CITY_INACTIVE";

const publicAuthPaths = [
  "/auth/login",
  "/auth/logout",
  "/auth/password-reset/request",
  "/auth/password-reset/confirm"
];

function notifyAuthorizationExpired(path: string) {
  if (typeof window === "undefined" || publicAuthPaths.includes(path)) {
    return;
  }

  window.dispatchEvent(new Event(AUTHORIZATION_EXPIRED_EVENT));
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const isFormData = options?.body instanceof FormData;

  const urlApi = getApiUrl();

  const res = await fetch(`${urlApi}${path}`, {
    ...options,
    credentials: "include",
    headers: isFormData
      ? { ...options?.headers } // Deixa o browser setar o Content-Type (multipart boundary)
      : {
          "Content-Type": "application/json",
          ...options?.headers
        }
  });

  if (!res.ok) {
    if (res.status === 401) {
      notifyAuthorizationExpired(path);
    }

    const error = await res.json().catch(() => ({}));
    if (error.code === CITY_INACTIVE_CODE && typeof window !== "undefined") {
      window.dispatchEvent(new Event(CITY_INACTIVE_EVENT));
    }
    throw new Error(error.message ?? `HTTP ${res.status}`);
  }

  // Handle empty responses
  const text = await res.text();
  if (!text) {
    return {} as T;
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    return text as unknown as T;
  }
}
