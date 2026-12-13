import { Camera, CirclePlay, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useSiteContent } from "../hooks/useSiteContent";
import { useToast } from "../context/ToastContextValue";

const icons = {
  instagram: Camera,
  facebook: UsersRound,
  youtube: CirclePlay,
};

const currentYear = new Date().getFullYear();

export default function Footer() {
  const { categories, photographyNote, restaurant } = useSiteContent();
  const { push } = useToast();

  function openSocial(social) {
    if (!social.url) {
      push({
        title: "Demo link",
        message: `A ${social.label} profile has not been configured.`,
      });
      return;
    }
    window.open(social.url, "_blank", "noopener,noreferrer");
  }

  return (
    <footer className="bg-ink text-ivory">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:px-8 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-serif text-3xl tracking-[0.16em]">{restaurant.name}</p>
          <p className="mt-4 text-sm leading-relaxed text-ivory/70">{restaurant.summary}</p>
        </div>
        <div>
          <p className="text-[0.72rem] tracking-[0.28em] text-gold uppercase">Quick Links</p>
          <ul className="mt-4 space-y-2 text-sm text-ivory/80">
            <li><Link className="transition hover:text-gold" to="/about">About Us</Link></li>
            <li><Link className="transition hover:text-gold" to="/gallery">Gallery</Link></li>
            <li><Link className="transition hover:text-gold" to="/offers">Offers</Link></li>
            <li><Link className="transition hover:text-gold" to="/reservations">Reservations</Link></li>
            <li><Link className="transition hover:text-gold" to="/track-order">Track Order</Link></li>
            <li><Link className="transition hover:text-gold" to="/contact">Contact Us</Link></li>
            <li><Link className="transition hover:text-gold" to="/login">Sign In / Account</Link></li>
            <li><Link className="transition hover:text-gold" to="/admin">Admin Portal</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-[0.72rem] tracking-[0.28em] text-gold uppercase">Explore Menu</p>
          <ul className="mt-4 space-y-2 text-sm text-ivory/80">
            {categories.map((category) => (
              <li key={category.id}>
                <Link className="transition hover:text-gold" to={`/menu/category/${category.id}`}>
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-[0.72rem] tracking-[0.28em] text-gold uppercase">Opening Hours</p>
          <p className="mt-4 text-xs tracking-wide text-gold/80 uppercase">{restaurant.hoursNote}</p>
          <ul className="mt-3 space-y-2 text-sm text-ivory/80">
            {restaurant.hours.map((row) => (
              <li key={row.days}>
                <span className="block text-ivory">{row.days}</span>
                <span>{row.time}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-3">
            {restaurant.socials.map((social) => {
              const Icon = icons[social.id] || Camera;
              return (
                <button
                  key={social.id}
                  type="button"
                  onClick={() => openSocial(social)}
                  className="flex h-10 w-10 items-center justify-center border border-white/15 text-ivory transition hover:border-gold hover:text-gold"
                  aria-label={social.label}
                >
                  <Icon size={16} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-6 text-xs text-ivory/55 md:flex-row md:items-center md:justify-between md:px-8">
          <p>© {currentYear} {restaurant.name} · Concept website; restaurant details are illustrative.</p>
          <div className="flex gap-4">
            <Link className="transition hover:text-gold" to="/privacy">Privacy Policy</Link>
            <Link className="transition hover:text-gold" to="/terms">Terms & Conditions</Link>
          </div>
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-8 text-xs leading-relaxed text-ivory/40 md:px-8">
          {photographyNote}
        </p>
      </div>
    </footer>
  );
}
