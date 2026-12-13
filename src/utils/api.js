const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const ADMIN_TOKEN_KEY = "lumiere_admin_token";

export function getAdminToken() {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAdminToken(token) {
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, validationErrors = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.validationErrors = validationErrors;
  }
}

export async function apiRequest(path, { method = "GET", body, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (
    !requestHeaders.Authorization &&
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/admin")
  ) {
    const adminToken = getAdminToken();
    if (adminToken) requestHeaders.Authorization = `Bearer ${adminToken}`;
  }
  if (body !== undefined && !requestHeaders["Content-Type"]) {
    requestHeaders["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      credentials: "include",
      headers: requestHeaders,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError("The backend could not be reached. Start the API server and try again.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(`The backend returned an unreadable response (${response.status}).`, response.status);
  }

  if (!payload || typeof payload !== "object") {
    throw new ApiError(`The backend returned an invalid response (${response.status}).`, response.status);
  }

  if (!response.ok || payload.success === false) {
    throw new ApiError(
      payload.message || "The request could not be completed.",
      response.status,
      Array.isArray(payload.errors) ? payload.errors : [],
    );
  }

  return payload;
}
