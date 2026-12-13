import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../components/Button";
import MenuCard from "../components/MenuCard";
import Page from "../components/Page";
import Photo from "../components/Photo";
import MenuNotice from "../components/MenuNotice";
import { useSiteContent } from "../hooks/useSiteContent";
import { useMenu } from "../hooks/useMenu";
import { formatPrice } from "../utils/format";
import { useCart } from "../hooks/useCart";

export default function FoodDetails() {
  const { slug } = useParams();
  const { categories } = useSiteContent();
  const { menuItems, status, error, refresh } = useMenu();
  const { items, addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const item = menuItems.find((menuItem) => menuItem.slug === slug);
  const isAvailable = item ? item.isAvailable !== false : false;
  const inOrderQty = item ? items.find((entry) => entry.menuItemId === (item._id || item.id))?.quantity || 0 : 0;

  if (status !== "ready") {
    return (
      <Page title="Menu">
        <section className="bg-ivory px-5 pt-36 pb-24">
          <div className="mx-auto max-w-6xl">
            <MenuNotice status={status} error={error} onRetry={refresh} />
          </div>
        </section>
      </Page>
    );
  }

  if (!item) {
    return (
      <Page title="Menu">
        <section className="bg-ivory px-5 pt-36 pb-24 text-center">
          <h1 className="font-serif text-5xl">This dish is not currently available</h1>
          <Link to="/menu" className="mt-6 inline-block text-[0.72rem] tracking-[0.2em] text-gold uppercase">
            Back to the menu
          </Link>
        </section>
      </Page>
    );
  }

  const category = categories.find((entry) => entry.id === item.category);
  const related = menuItems
    .filter((menuItem) => menuItem.category === item.category && menuItem.slug !== item.slug)
    .slice(0, 3);

  return (
    <Page title={item.name}>
      <article className="bg-ivory pt-28">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:px-8 lg:grid-cols-2 lg:py-16">
          <Photo src={item.image} alt={item.alt} priority className="aspect-[4/5] w-full object-cover" />
          <div>
            <p className="text-sm text-stone">
              <Link to="/menu" className="transition hover:text-gold">Menu</Link>
              <span aria-hidden="true"> / </span>
              <Link to={`/menu/category/${item.category}`} className="transition hover:text-gold">
                {category?.label}
              </Link>
            </p>
            {item.badge ? (
              <p className="mt-5 text-[0.68rem] tracking-[0.22em] text-gold uppercase">{item.badge}</p>
            ) : null}
            <h1 className="mt-2 font-serif text-5xl leading-tight md:text-6xl">{item.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <p className="font-serif text-3xl text-gold">{formatPrice(item.price)}</p>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-[0.65rem] font-medium tracking-[0.16em] uppercase ${
                  isAvailable
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-red-300 bg-red-50 text-red-800"
                }`}
              >
                {isAvailable ? "Available Today" : "Currently Unavailable"}
              </span>
            </div>
            <p className="mt-6 text-base leading-relaxed text-muted">{item.description}</p>
            {item.notes.length ? (
              <ul className="mt-6 flex flex-wrap gap-2">
                {item.notes.map((note) => (
                  <li key={note} className="border border-beige px-3 py-1 text-xs tracking-wide text-stone uppercase">
                    {note}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="inline-flex min-h-12 items-center border border-beige bg-cream">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="h-12 w-11 text-lg text-ink transition hover:bg-beige"
                >
                  −
                </button>
                <span className="w-10 text-center text-sm font-medium">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="h-12 w-11 text-lg text-ink transition hover:bg-beige"
                >
                  +
                </button>
              </div>
              <Button onClick={() => addItem(item, quantity)} disabled={!isAvailable}>
                {!isAvailable
                  ? "Currently Unavailable"
                  : inOrderQty
                    ? `Add to Order (${inOrderQty} in order)`
                    : "Add to Order"}
              </Button>
              {inOrderQty > 0 ? (
                <Button to="/checkout" variant="outlineDark">
                  Go to Checkout
                </Button>
              ) : null}
              <Button to="/reservations">Reserve a Table</Button>
              <Button to="/menu" variant="outlineDark">
                Back to Menu
              </Button>
            </div>
          </div>
        </div>
      </article>
      {related.length ? (
        <section className="bg-cream">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
            <h2 className="font-serif text-4xl">More from {category?.label}</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((relatedItem) => (
                <MenuCard key={relatedItem.slug} item={relatedItem} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </Page>
  );
}
