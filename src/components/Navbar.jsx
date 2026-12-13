import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useScrolled } from "../hooks/useScrolled";
import { useSiteContent } from "../hooks/useSiteContent";
import Button from "./Button";

const links = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/menu", label: "Menu" },
  { to: "/gallery", label: "Gallery" },
  { to: "/offers", label: "Offers" },
  { to: "/reservations", label: "Reservations" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const { restaurant } = useSiteContent();
  const { user } = useAuth();
  const { items } = useCart();
  const cartCount = items.reduce((total, item) => total + item.quantity, 0);
  const { pathname } = useLocation();
  const scrolled = useScrolled(20);
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const reduce = useReducedMotion();
  const onHero = pathname === "/";
  const solid = scrolled || !onHero || open;

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  const linkClass = ({ isActive }) =>
    `relative whitespace-nowrap text-[0.7rem] tracking-[0.18em] uppercase transition ${
      solid ? "text-ink/80 hover:text-ink" : "text-ivory/85 hover:text-ivory"
    } ${isActive ? (solid ? "text-ink" : "text-ivory") : ""} after:absolute after:-bottom-2 after:left-0 after:h-px after:bg-gold after:transition-all ${
      isActive ? "after:w-full" : "after:w-0"
    }`;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition duration-300 ${
        solid ? "border-b border-beige/80 bg-ivory/95 shadow-sm backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <a
        href="#main"
        className="sr-only z-[60] bg-ivory px-4 py-3 text-sm text-ink focus:fixed focus:top-2 focus:left-2 focus:not-sr-only"
      >
        Skip to main content
      </a>
      <div className={`mx-auto flex max-w-6xl items-center justify-between px-5 transition-[height] duration-300 md:px-8 ${scrolled ? "h-16" : "h-20"}`}>
        <Link to="/" className="leading-none" aria-label={`${restaurant.name} home`}>
          <span className={`font-serif tracking-[0.18em] transition-all duration-300 ${scrolled ? "text-2xl" : "text-[1.7rem]"} ${solid ? "text-ink" : "text-ivory"}`}>
            {restaurant.name}
          </span>
          <span
            className={`mt-1 block text-[0.55rem] tracking-[0.42em] ${solid ? "text-gold" : "text-gold-soft"}`}
          >
            {restaurant.tagline}
          </span>
        </Link>

        <nav className="hidden items-center gap-4 xl:gap-6 lg:flex" aria-label="Primary">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/"} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
          <NavLink to="/login" className={linkClass}>
            {user ? "Account" : "Sign In"}
          </NavLink>
          <NavLink to="/checkout" className={linkClass} aria-label={`Checkout, ${cartCount} items in order`}>
            <span className="inline-flex items-center gap-2">
              <ShoppingBag size={16} /> Order{cartCount ? ` (${cartCount})` : ""}
            </span>
          </NavLink>
          <Button to="/reservations" className="whitespace-nowrap px-4 py-3 xl:px-5">
            Book a Table
          </Button>
        </nav>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/checkout"
            aria-label={`Checkout, ${cartCount} items in order`}
            className={`inline-flex h-11 items-center gap-1.5 rounded-full border border-current/20 px-3 text-[0.68rem] tracking-[0.14em] uppercase transition hover:border-gold hover:text-gold ${solid ? "text-ink" : "text-ivory"}`}
          >
            <ShoppingBag size={15} />
            <span>{cartCount}</span>
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-current/20 transition hover:border-gold hover:text-gold ${solid ? "text-ink" : "text-ivory"}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.nav
            id="mobile-menu"
            aria-label="Mobile"
            initial={reduce ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="border-t border-beige bg-ivory lg:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `px-1 py-3 text-sm tracking-[0.18em] uppercase ${
                      isActive ? "text-gold" : "text-ink"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <NavLink
                to="/login"
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `px-1 py-3 text-sm tracking-[0.18em] uppercase ${
                    isActive ? "text-gold" : "text-ink"
                  }`
                }
              >
                {user ? "Account" : "Sign In"}
              </NavLink>
              <NavLink
                to="/checkout"
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `px-1 py-3 text-sm tracking-[0.18em] uppercase ${
                    isActive ? "text-gold" : "text-ink"
                  }`
                }
              >
                Order{cartCount ? ` (${cartCount})` : ""}
              </NavLink>
              <Button to="/reservations" className="mt-3 w-full" onClick={() => setOpen(false)}>
                Book a Table
              </Button>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
