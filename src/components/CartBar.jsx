import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCart } from "../hooks/useCart";
import { formatPrice } from "../utils/format";

const hiddenPrefixes = ["/checkout", "/booking-checkout", "/payment", "/admin"];

export default function CartBar() {
  const { items } = useCart();
  const { pathname } = useLocation();
  const reduce = useReducedMotion();

  const hidden = hiddenPrefixes.some((prefix) => pathname.startsWith(prefix));
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <AnimatePresence>
      {!hidden && totalCount > 0 ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: 16 }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
        >
          <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-4 rounded-full border border-gold/45 bg-ink/95 px-5 py-3 text-ivory shadow-[0_18px_45px_rgba(20,18,16,0.35)] backdrop-blur-md">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold/20 text-gold">
                <ShoppingBag size={16} />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-medium tracking-[0.14em] text-gold-soft uppercase">
                  {totalCount} {totalCount === 1 ? "dish" : "dishes"} selected
                </p>
                <p className="mt-0.5 font-serif text-lg text-ivory">{formatPrice(subtotal)}</p>
              </div>
            </div>
            <Link
              to="/checkout"
              className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2.5 text-[0.68rem] font-semibold tracking-[0.16em] text-ink uppercase transition hover:bg-[#c6a36e]"
            >
              Checkout <ArrowRight size={14} />
            </Link>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
