import { useSiteContent } from "../hooks/useSiteContent";
import Button from "../components/Button";
import Page from "../components/Page";
import PageHero from "../components/PageHero";
import Photo from "../components/Photo";
import Reveal from "../components/Reveal";

export default function About() {
  const { restaurant } = useSiteContent();

  return (
    <Page title="About Us">
      <PageHero
        image="/images/about-restaurant.jpg"
        alt="Guests dining together in a warm restaurant"
        eyebrow="About Us"
        title="Where Passion Meets Exceptional Taste"
        text={restaurant.aboutLead}
      />
      <section className="bg-ivory">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:px-8 lg:grid-cols-2">
          <Photo
            src="/images/restaurant-interior.jpg"
            alt="The main dining room with tables prepared for service"
            className="aspect-[4/5] w-full object-cover"
          />
          <Reveal>
            <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">The house</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">A room built for a long meal</h2>
            {restaurant.aboutMore.map((paragraph) => (
              <p key={paragraph} className="mt-4 text-base leading-relaxed text-muted">
                {paragraph}
              </p>
            ))}
          </Reveal>
        </div>
      </section>
      <section className="bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">Our philosophy</p>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {restaurant.philosophy.map((item) => (
              <article key={item.title} className="border-t border-gold/50 pt-6">
                <h3 className="font-serif text-3xl">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-charcoal text-ivory">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:px-8 lg:grid-cols-2">
          <Photo
            src="/images/chef.jpg"
            alt="A chef in whites seasoning food in a professional kitchen"
            className="aspect-[4/5] w-full object-cover"
          />
          <div>
            <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">{restaurant.chef.role}</p>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">{restaurant.chef.name}</h2>
            <p className="mt-5 text-base leading-relaxed text-ivory/75">{restaurant.chef.bio}</p>
            <p className="mt-4 text-sm text-gold-soft">{restaurant.chef.note}</p>
          </div>
        </div>
      </section>
      <section className="bg-ivory">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:px-8 lg:grid-cols-2">
          <div>
            <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">Private dining</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">A quieter room for the occasion</h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              A more intimate setting for celebrations, with the same thoughtful cooking and attentive hospitality.
              Share a little about your occasion when requesting a table.
            </p>
            <Button to="/reservations" className="mt-8">
              Reserve a Table
            </Button>
          </div>
          <Photo
            src="/images/private-dining.jpg"
            alt="Banquette seating in an elegant private dining room"
            className="aspect-[4/3] w-full object-cover"
          />
        </div>
      </section>
    </Page>
  );
}
