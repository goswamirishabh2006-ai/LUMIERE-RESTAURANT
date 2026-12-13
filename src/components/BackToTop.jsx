import { useReducedMotion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { useScrolled } from "../hooks/useScrolled";

export default function BackToTop() {
  const visible = useScrolled(500);
  const reduce = useReducedMotion();

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() =>
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
      }
      className="fixed bottom-5 left-4 z-40 flex h-11 w-11 items-center justify-center border border-gold/50 bg-charcoal text-ivory shadow-lg transition hover:bg-gold hover:text-ink sm:bottom-6 sm:left-6"
      aria-label="Back to top"
    >
      <ArrowUp size={18} />
    </button>
  );
}
