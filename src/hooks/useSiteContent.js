import { useContext } from "react";
import { SiteContentContext } from "../context/SiteContentContextValue";

export function useSiteContent() {
  const context = useContext(SiteContentContext);
  if (!context) throw new Error("useSiteContent must be used within SiteContentProvider");
  return context.content;
}

export function useSiteContentRefresh() {
  const context = useContext(SiteContentContext);
  if (!context) throw new Error("useSiteContentRefresh must be used within SiteContentProvider");
  return context.refresh;
}
