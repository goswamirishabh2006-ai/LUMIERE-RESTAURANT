import { useSiteContent } from "../../hooks/useSiteContent";
import Button from "../Button";
import Photo from "../Photo";
import Reveal from "../Reveal";

export default function AboutPreview() {
  const { restaurant } = useSiteContent();

  return (
    <section id="about" className="bg-cream">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:px-8 lg:grid-cols-2 lg:py-28">
        <Reveal className="relative">
          <div className="absolute top-6 left-6 hidden h-full w-full border border-gold/50 lg:block" />
          <Photo
            src="/images/about-restaurant.jpg"
            alt="Guests gathered around a warmly lit restaurant table"
            className="relative aspect-[4/5] w-full object-cover"
          />
        </Reveal>
        <Reveal delay={0.1}>
          <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">About the restaurant</p>
          <h2 className="mt-3 font-serif text-4xl leading-[1.05] text-ink md:text-5xl">
            Where Passion Meets Exceptional Taste
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted">{restaurant.aboutLead}</p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-serif text-2xl">Our philosophy</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Seasonality, quiet technique, and a dining room that lets the table set the pace.
              </p>
            </div>
            <div>
              <h3 className="font-serif text-2xl">Our passion</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Cooking that respects the ingredient, and hospitality that feels personal rather than performed.
              </p>
            </div>
          </div>
          <Button to="/about" variant="outlineDark" className="mt-8">
            Read More
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
