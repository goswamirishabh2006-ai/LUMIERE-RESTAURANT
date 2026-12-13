import { Award, ChefHat, Handshake, Lamp, Leaf, Sparkles } from "lucide-react";
import { useSiteContent } from "../../hooks/useSiteContent";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";

const icons = { Leaf, ChefHat, Handshake, Lamp, Award, Sparkles };

export default function WhyChooseUs() {
  const { restaurant } = useSiteContent();

  return (
    <section className="bg-cream">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
        <Reveal>
          <SectionHeading
            eyebrow="Why LUMIÈRE"
            title="The details guests feel"
            text="Thoughtful ingredients, gracious service, and a sense of occasion in every detail."
          />
        </Reveal>
        <div className="mt-12 grid gap-px bg-beige sm:grid-cols-2 lg:grid-cols-3">
          {restaurant.features.map((feature, index) => {
            const Icon = icons[feature.icon] || Award;
            return (
              <Reveal key={feature.title} delay={index * 0.05} className="group bg-cream p-8 transition-colors duration-300 hover:bg-ivory">
                <span className="flex h-11 w-11 items-center justify-center border border-gold/35 transition-colors duration-300 group-hover:border-gold">
                  <Icon className="text-gold" size={20} strokeWidth={1.4} />
                </span>
                <h3 className="mt-5 font-serif text-2xl text-ink">{feature.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{feature.text}</p>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
