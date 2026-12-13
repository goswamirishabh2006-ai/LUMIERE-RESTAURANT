import { Link, useParams } from "react-router-dom";
import MenuBrowser from "../components/MenuBrowser";
import Page from "../components/Page";
import PageHero from "../components/PageHero";
import { useSiteContent } from "../hooks/useSiteContent";

const images = {
  starters: { src: "/images/salad.jpg", alt: "A fresh composed garden bowl" },
  mains: { src: "/images/signature-steak.jpg", alt: "A grilled steak on a dark plate" },
  italian: { src: "/images/pizza.jpg", alt: "A wood-fired margherita pizza" },
  indian: { src: "/images/paneer.jpg", alt: "Paneer in a spiced tomato gravy" },
  desserts: { src: "/images/dessert.jpg", alt: "Chocolate cake with pouring chocolate sauce" },
  beverages: { src: "/images/cocktail.jpg", alt: "A sparkling citrus cooler with mint and lime" },
};

export default function MenuCategory() {
  const { category: categoryId } = useParams();
  const { categories } = useSiteContent();
  const category = categories.find((entry) => entry.id === categoryId);

  if (!category) {
    return (
      <Page title="Menu">
        <section className="bg-ivory px-5 pt-36 pb-24 text-center">
          <h1 className="font-serif text-5xl">That course is not on the menu</h1>
          <Link to="/menu" className="mt-6 inline-block text-[0.72rem] tracking-[0.2em] text-gold uppercase">
            View the full menu
          </Link>
        </section>
      </Page>
    );
  }

  const image = images[category.id] || {
    src: "/images/restaurant-interior.jpg",
    alt: `${category.label} at the restaurant`,
  };

  return (
    <Page title={category.label}>
      <PageHero
        image={image.src}
        alt={image.alt}
        eyebrow="Menu category"
        title={category.label}
        text={`Explore our ${category.label.toLowerCase()} selection, prepared with care and meant to be enjoyed together.`}
      />
      <section className="bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
          <MenuBrowser category={category.id} />
        </div>
      </section>
    </Page>
  );
}
