import { useMenu } from "../../hooks/useMenu";
import { formatPrice } from "../../utils/format";
import Button from "../Button";
import MenuNotice from "../MenuNotice";
import Photo from "../Photo";
import Reveal from "../Reveal";

export default function ChefsSpecial() {
  const { menuItems, status, error, refresh } = useMenu();
  const dish = menuItems.find((item) => item.badge === "Chef's Special");

  if (status !== "ready") {
    return (
      <section className="bg-charcoal px-5 py-16">
        <div className="mx-auto max-w-6xl">
          <MenuNotice status={status} error={error} onRetry={refresh} />
        </div>
      </section>
    );
  }
  if (!dish) return null;

  return (
    <section className="bg-charcoal text-ivory">
      <div className="grid lg:grid-cols-12">
        <div className="relative min-h-[420px] lg:col-span-7">
          <Photo
            src={dish.image}
            alt={dish.alt}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
        <Reveal className="flex items-center px-5 py-16 md:px-12 lg:col-span-5 lg:py-24">
          <div>
            <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">Crafted by Our Chefs</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">{dish.name}</h2>
            <p className="mt-5 text-base leading-relaxed text-ivory/75">{dish.description}</p>
            <p className="mt-6 font-serif text-3xl text-gold">{formatPrice(dish.price)}</p>
            <Button to={`/menu/${dish.slug}`} variant="light" className="mt-8">
              Discover More
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
