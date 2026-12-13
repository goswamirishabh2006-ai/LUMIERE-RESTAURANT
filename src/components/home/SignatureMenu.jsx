import { useMemo, useState } from "react";
import { useSiteContent } from "../../hooks/useSiteContent";
import { useMenu } from "../../hooks/useMenu";
import Button from "../Button";
import MenuCard from "../MenuCard";
import MenuNotice from "../MenuNotice";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";

export default function SignatureMenu() {
  const [category, setCategory] = useState("all");
  const { categories } = useSiteContent();
  const { menuItems, status, error, refresh } = useMenu();

  const items = useMemo(() => {
    if (category !== "all") return menuItems.filter((item) => item.category === category);
    const flagged = menuItems.filter((item) => item.badge);
    const rest = menuItems.filter((item) => !item.badge);
    return [...flagged, ...rest].slice(0, 6);
  }, [category, menuItems]);

  return (
    <section className="bg-ivory">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
        <Reveal>
          <SectionHeading
            eyebrow="Signature menu"
            title="Dishes worth lingering over"
            text="Seasonal ingredients, considered technique, and generous flavours come together in every course."
          />
        </Reveal>
        <MenuNotice status={status} error={error} onRetry={refresh} />
        {status === "ready" ? (
          <>
        <div className="mt-10 flex flex-wrap gap-2 pb-1" role="group" aria-label="Signature menu categories">
          <button
            type="button"
            aria-pressed={category === "all"}
            onClick={() => setCategory("all")}
            className={`shrink-0 border px-4 py-2 text-[0.68rem] tracking-[0.18em] uppercase transition ${
              category === "all" ? "border-ink bg-ink text-ivory" : "border-beige text-ink hover:border-gold"
            }`}
          >
            All
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
              className={`shrink-0 border px-4 py-2 text-[0.68rem] tracking-[0.18em] uppercase transition ${
                category === item.id ? "border-ink bg-ink text-ivory" : "border-beige text-ink hover:border-gold"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <MenuCard key={item.slug} item={item} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Button to="/menu" variant="outlineDark">
            View Full Menu
          </Button>
        </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
