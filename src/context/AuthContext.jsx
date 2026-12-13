import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./AuthContextValue";
import { apiRequest } from "../utils/api";

const TOKEN_STORAGE_KEY = "lumiere_customer_token";

function readStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function writeStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(readStoredToken()));

  const persistSession = useCallback((nextToken, nextAccount) => {
    writeStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextAccount);
  }, []);

  const authorizedRequest = useCallback(
    (path, options = {}, overrideToken) => {
      const activeToken = overrideToken ?? token;
      return apiRequest(path, {
        ...options,
        headers: {
          ...(options.headers || {}),
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
      });
    },
    [token],
  );

  useEffect(() => {
    const storedToken = readStoredToken();
    if (!storedToken) return;

    let active = true;
    apiRequest("/auth/profile", {
      headers: { Authorization: `Bearer ${storedToken}` },
    })
      .then((response) => {
        if (!active) return;
        if (response.data?.account?.role === "customer") {
          setUser(response.data.account);
        } else {
          persistSession("", null);
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) persistSession("", null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [persistSession]);

  const login = useCallback(
    async ({ email, password }) => {
      const response = await apiRequest("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });
      persistSession(response.data.token, response.data.account);
      return response.data.account;
    },
    [persistSession],
  );

  const register = useCallback(
    async ({ name, email, phone, password }) => {
      const response = await apiRequest("/auth/register", {
        method: "POST",
        body: {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        },
      });
      persistSession(response.data.token, response.data.account);
      return response.data.account;
    },
    [persistSession],
  );

  const updateProfile = useCallback(
    async ({ name, email, phone }) => {
      const response = await authorizedRequest("/auth/profile", {
        method: "PUT",
        body: {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
        },
      });
      setUser(response.data.account);
      return response.data.account;
    },
    [authorizedRequest],
  );

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const response = await authorizedRequest("/auth/change-password", {
        method: "PUT",
        body: { currentPassword, newPassword },
      });
      persistSession(response.data.token, response.data.account);
      return response.data.account;
    },
    [authorizedRequest, persistSession],
  );

  const logout = useCallback(async () => {
    try {
      if (token) await authorizedRequest("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session even if the token already expired server-side.
    } finally {
      persistSession("", null);
    }
  }, [authorizedRequest, persistSession, token]);

  const value = useMemo(
    () => ({
      user,
      token,
      checking,
      login,
      register,
      updateProfile,
      changePassword,
      logout,
    }),
    [user, token, checking, login, register, updateProfile, changePassword, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
