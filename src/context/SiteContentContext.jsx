import { useCallback, useEffect, useMemo, useState } from "react";
import { SiteContentContext } from "./SiteContentContextValue";
import { apiRequest } from "../utils/api";

const STARTUP_RETRY_ATTEMPTS = 8;
const STARTUP_RETRY_DELAY_MS = 1000;

function isTransientStartupError(error) {
  return error?.status === 0 || error?.status === 502 || error?.status === 503 || error?.status === 504;
}

async function fetchSiteContentWithRetry(signal) {
  for (let attempt = 1; attempt <= STARTUP_RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await apiRequest("/site-content");
    } catch (requestError) {
      if (signal?.aborted || !isTransientStartupError(requestError) || attempt === STARTUP_RETRY_ATTEMPTS) {
        throw requestError;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, STARTUP_RETRY_DELAY_MS);
      });
    }
  }
  return null;
}

export function SiteContentProvider({ children }) {
  const [content, setContent] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const applyContent = useCallback(async (signal) => {
    try {
      const response = await fetchSiteContentWithRetry(signal);
      if (signal?.aborted) return false;
      setContent(response.data);
      setStatus("ready");
      return true;
    } catch (requestError) {
      if (signal?.aborted) return false;
      setError(requestError.message);
      setStatus("error");
      return false;
    }
  }, []);

  const refresh = useCallback(() => {
    setStatus("loading");
    setError("");
    return applyContent();
  }, [applyContent]);

  useEffect(() => {
    const controller = new AbortController();
    fetchSiteContentWithRetry(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setContent(response.data);
        setStatus("ready");
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        setStatus("error");
      });
    return () => {
      controller.abort();
    };
  }, []);

  const value = useMemo(() => ({ content, status, error, refresh }), [content, status, error, refresh]);

  if (status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ivory px-5 text-center" role="status">
        <div>
          <p className="font-serif text-3xl text-ink">Loading restaurant content</p>
          <p className="mt-3 text-sm text-muted">Connecting to the restaurant database…</p>
        </div>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ivory px-5 text-center">
        <div role="alert" className="max-w-xl">
          <p className="font-serif text-3xl text-ink">Restaurant content is unavailable</p>
          <p className="mt-3 text-sm leading-relaxed text-muted">{error}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Confirm the API is running and site content has been seeded, then try again.
          </p>
          <button
            type="button"
            onClick={refresh}
            className="mt-6 border border-ink px-5 py-3 text-[0.68rem] tracking-[0.2em] text-ink uppercase transition hover:bg-ink hover:text-ivory"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}
