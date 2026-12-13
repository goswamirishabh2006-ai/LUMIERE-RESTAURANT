import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSiteContent } from "../hooks/useSiteContent";
import { useMenu } from "../hooks/useMenu";
import MenuCard from "./MenuCard";
import MenuNotice from "./MenuNotice";

export default function MenuBrowser({ category = "all" }) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("default");
  const { categories } = useSiteContent();
  const active = categories.find((entry) => entry.id === category);
  const { menuItems, status, error, refresh } = useMenu();

  const items = useMemo(() => {
    const base = category === "all" ? menuItems : menuItems.filter((item) => item.category === category);
    const needle = query.trim().toLowerCase();
    const filtered = !needle
      ? base
      : base.filter((item) => {
          const label = categories.find((entry) => entry.id === item.category)?.label.toLowerCase() ?? "";
          return (
            item.name.toLowerCase().includes(needle) ||
            item.summary.toLowerCase().includes(needle) ||
            label.includes(needle)
          );
        });
    if (sortBy === "price-asc") return [...filtered].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") return [...filtered].sort((a, b) => b.price - a.price);
    return filtered;
  }, [category, categories, menuItems, query, sortBy]);

  return (
    <div>
      <MenuNotice status={status} error={error} onRetry={refresh} />
      {status === "ready" ? (
        <>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <nav className="flex flex-wrap gap-2 pb-1" aria-label="Menu categories">
          <Link
            to="/menu"
            aria-current={category === "all" ? "page" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-[0.68rem] tracking-[0.18em] uppercase transition ${
              category === "all"
                ? "border-ink bg-ink text-ivory"
                : "border-beige bg-ivory text-ink hover:border-gold"
            }`}
          >
            All
          </Link>
          {categories.map((item) => (
            <Link
              key={item.id}
              to={`/menu/category/${item.id}`}
              aria-current={category === item.id ? "page" : undefined}
              className={`shrink-0 rounded-full border px-4 py-2 text-[0.68rem] tracking-[0.18em] uppercase transition ${
                category === item.id
                  ? "border-ink bg-ink text-ivory"
                  : "border-beige bg-ivory text-ink hover:border-gold"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
          <label className="relative block w-full sm:w-60">
            <span className="sr-only">Search the menu</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={active ? `Search ${active.label}` : "Search the menu"}
              className="w-full rounded-lg border border-beige bg-ivory py-3 pr-4 pl-10 text-sm text-ink outline-none transition focus:border-gold"
            />
          </label>
          <label className="block w-full sm:w-44">
            <span className="sr-only">Sort dishes</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort dishes"
              className="w-full rounded-lg border border-beige bg-ivory px-3 py-3 text-sm text-ink outline-none transition focus:border-gold"
            >
              <option value="default">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </label>
        </div>
      </div>

      <p className="mt-6 text-sm text-stone">
        {items.length} {items.length === 1 ? "dish" : "dishes"}
        {query ? ` matching “${query.trim()}”` : ""}
      </p>

      {items.length ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <MenuCard key={item.slug} item={item} />
          ))}
        </div>
      ) : (
        <div className="mt-8 border border-beige bg-ivory px-6 py-12 text-center">
          <p className="font-serif text-3xl text-ink">Nothing matches that search</p>
          <p className="mt-3 text-sm text-muted">Try another word, or browse the full menu.</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-6 text-[0.72rem] tracking-[0.2em] text-gold uppercase"
          >
            Clear search
          </button>
        </div>
      )}
        </>
      ) : null}
    </div>
  );
}
