import { useSiteContent } from "../hooks/useSiteContent";

export default function Hours({ light = false }) {
  const { restaurant } = useSiteContent();

  return (
    <div>
      <p className={`text-[0.72rem] tracking-[0.28em] uppercase ${light ? "text-gold" : "text-gold"}`}>
        Opening Hours
      </p>
      <p className={`mt-3 text-sm ${light ? "text-ivory/70" : "text-muted"}`}>{restaurant.hoursNote}</p>
      <ul className="mt-5 divide-y divide-beige/80">
        {restaurant.hours.map((row) => (
          <li key={row.days} className="flex items-baseline justify-between gap-6 py-3">
            <span className={`font-serif text-2xl ${light ? "text-ivory" : "text-ink"}`}>{row.days}</span>
            <span className={`text-sm ${light ? "text-ivory/75" : "text-muted"}`}>{row.time}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
