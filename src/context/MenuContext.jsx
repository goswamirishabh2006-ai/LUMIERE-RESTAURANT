import { useCallback, useMemo, useState } from "react";
import { MenuContext } from "./MenuContextValue";
import { useSiteContent } from "../hooks/useSiteContent";
import { apiRequest } from "../utils/api";

function mapMenuItem(item) {
  return {
    ...item,
    summary: item.summary || item.description,
    alt: item.alt || item.name,
    notes: Array.isArray(item.notes) ? item.notes : [],
    badge: item.isFeatured ? "Chef's Special" : item.isPopular ? "Popular" : "",
  };
}

export function MenuProvider({ children }) {
  const content = useSiteContent();
  const [menuItems, setMenuItems] = useState(() => content.menuItems.map(mapMenuItem));
  const [status, setStatus] = useState("ready");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const response = await apiRequest("/site-content");
      setMenuItems(response.data.menuItems.map(mapMenuItem));
      setError("");
      setStatus("ready");
      return true;
    } catch (requestError) {
      setStatus("error");
      setError(requestError.message);
      return false;
    }
  }, []);

  const value = useMemo(() => ({ menuItems, status, error, refresh }), [menuItems, status, error, refresh]);
  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}
