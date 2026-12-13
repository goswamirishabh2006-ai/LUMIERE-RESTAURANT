import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../hooks/useCart";
import { useSiteContent } from "../hooks/useSiteContent";
import { formatPrice } from "../utils/format";
import Photo from "./Photo";

export default function MenuCard({ item }) {
  const reduce = useReducedMotion();
  const { categories } = useSiteContent();
  const { items, addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const category = categories.find((entry) => entry.id === item.category);
  const itemId = item._id || item.id;
  const isAvailable = item.isAvailable !== false;
  const inOrderQty = items.find((entry) => entry.menuItemId === itemId)?.quantity || 0;

  function handleAdd() {
    if (!isAvailable) return;
    addItem(item);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <motion.article
      whileHover={reduce ? undefined : { y: -6 }}
      transition={{ duration: 0.35 }}
      className="group h-full overflow-hidden rounded-xl border border-beige/80 bg-ivory shadow-[0_16px_40px_rgba(20,18,16,0.06)] transition-[transform,box-shadow,border-color] duration-300 hover:border-gold/50 hover:shadow-[0_24px_50px_rgba(20,18,16,0.12)]"
    >
      <div className="flex h-full flex-col">
        <Link to={`/menu/${item.slug}`} className="flex flex-1 flex-col">
          <div className="relative aspect-[4/3] overflow-hidden bg-beige">
            <Photo
              src={item.image}
              alt={item.alt}
              className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
            {!isAvailable ? (
              <span className="absolute top-3 left-3 bg-neutral-900/90 px-2.5 py-1 text-[0.62rem] tracking-[0.18em] text-red-200 uppercase">
                Currently Unavailable
              </span>
            ) : item.badge ? (
              <span className="absolute top-3 left-3 bg-ink/85 px-2.5 py-1 text-[0.62rem] tracking-[0.18em] text-gold uppercase">
                {item.badge}
              </span>
            ) : null}
          </div>
          <div className="flex flex-1 flex-col p-6">
            <p className="text-[0.68rem] tracking-[0.22em] text-gold uppercase">{category?.label}</p>
            <h3 className="mt-2 font-serif text-2xl leading-tight text-ink">{item.name}</h3>
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{item.summary}</p>
            <div className="mt-5 flex items-center justify-between border-t border-beige/70 pt-4">
              <p className="font-serif text-xl text-ink">{formatPrice(item.price)}</p>
              <span className="inline-flex items-center gap-1 text-[0.68rem] tracking-[0.18em] text-stone uppercase transition group-hover:text-gold">
                View <ArrowUpRight size={14} />
              </span>
            </div>
          </div>
        </Link>
        <div className="mx-6 mb-6 flex items-center gap-2">
          <button
            type="button"
            disabled={!isAvailable}
            onClick={handleAdd}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 border px-4 py-3 text-[0.68rem] tracking-[0.16em] uppercase transition ${
              !isAvailable
                ? "cursor-not-allowed border-beige bg-cream text-stone"
                : justAdded
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-ink text-ink hover:bg-ink hover:text-ivory"
            }`}
          >
            {justAdded ? <Check size={15} /> : isAvailable ? <Plus size={15} /> : null}
            {!isAvailable
              ? "Unavailable"
              : justAdded
                ? "Added"
                : inOrderQty
                  ? `Add to Order (${inOrderQty})`
                  : "Add to Order"}
          </button>
          {inOrderQty > 0 ? (
            <Link
              to="/checkout"
              className="inline-flex min-h-11 items-center justify-center border border-gold bg-cream px-3 py-3 text-[0.65rem] tracking-[0.14em] text-ink uppercase transition hover:bg-gold hover:text-ink"
            >
              Checkout
            </Link>
          ) : null}
        </div>
      </div>
    </motion.article>
  );
}
