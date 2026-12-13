import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { useSiteContent } from "../../hooks/useSiteContent";
import Button from "../Button";
import Photo from "../Photo";

export default function Hero() {
  const reduce = useReducedMotion();
  const { restaurant } = useSiteContent();

  return (
    <section className="relative flex min-h-[100svh] items-end overflow-hidden bg-ink">
      <Photo
        src="/images/hero-restaurant.jpg"
        alt="A candlelit fine-dining table with wine glasses and a plated scallop course"
        priority
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/35 via-transparent to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/50 to-ink/20" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
      <motion.div
        className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-32 pb-28 md:px-8"
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="inline-flex items-center gap-3 text-[0.68rem] font-medium tracking-[0.3em] text-gold-soft uppercase">
          <span aria-hidden="true" className="h-px w-8 bg-gold" />
          {restaurant.name} · {restaurant.tagline}
        </p>
        <h1 className="mt-6 max-w-4xl font-serif text-5xl leading-[0.94] text-ivory sm:text-6xl md:text-7xl lg:text-8xl">
          An Extraordinary Dining Experience
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-ivory/85 md:text-lg">
          Thoughtfully sourced ingredients, considered technique, and gracious service—every detail made for an
          evening worth savouring.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button to="/menu" variant="gold">
            Explore Our Menu
          </Button>
          <Button to="/reservations" variant="outline" className="text-ivory">
            Reserve a Table
          </Button>
        </div>
        <dl className="mt-12 grid max-w-2xl grid-cols-1 gap-4 border-t border-white/15 pt-6 text-xs tracking-[0.16em] text-ivory/75 uppercase sm:grid-cols-3">
          <div>
            <dt className="text-gold-soft">Daily Service</dt>
            <dd className="mt-1 font-normal text-ivory">11:00 AM – 10:00 PM</dd>
          </div>
          <div>
            <dt className="text-gold-soft">Table Options</dt>
            <dd className="mt-1 font-normal text-ivory">2, 3, 4 &amp; 6-Seater</dd>
          </div>
          <div>
            <dt className="text-gold-soft">Online Ordering</dt>
            <dd className="mt-1 font-normal text-ivory">Dine In · Takeaway · Delivery</dd>
          </div>
        </dl>
      </motion.div>
      <button
        type="button"
        onClick={() =>
          document.getElementById("about")?.scrollIntoView({
            behavior: reduce ? "auto" : "smooth",
          })
        }
        className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 text-[0.65rem] tracking-[0.28em] text-ivory/80 uppercase"
      >
        Scroll
        <ArrowDown size={16} className="scroll-cue" />
      </button>
    </section>
  );
}
