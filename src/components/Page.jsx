import { motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

export default function Page({ title = false, children, className = "" }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    document.title = title ? `${title} · LUMIÈRE` : "LUMIÈRE · Fine Dining";
  }, [title]);

  return (
    <motion.main
      id="main"
      tabIndex={-1}
      className={className}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -8 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.main>
  );
}
