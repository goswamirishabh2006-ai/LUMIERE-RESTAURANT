import { Mail, MapPin, Phone } from "lucide-react";
import ContactForm from "../components/ContactForm";
import Hours from "../components/Hours";
import Page from "../components/Page";
import PageHero from "../components/PageHero";
import { useSiteContent } from "../hooks/useSiteContent";

export default function Contact() {
  const { restaurant } = useSiteContent();

  return (
    <Page title="Contact Us">
      <PageHero
        image="/images/restaurant-interior.jpg"
        alt="The dining room of a restaurant with tables ready for guests"
        eyebrow="Contact"
        title="Contact Us"
        text="We would be delighted to help with a reservation, a celebration, or any questions about your visit."
      />
      <section className="bg-ivory">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:py-20">
          <div className="space-y-8 border border-beige bg-cream p-6 md:p-8">
            <div className="flex gap-4">
              <MapPin className="mt-1 text-gold" size={18} />
              <div>
                <p className="text-[0.68rem] tracking-[0.22em] text-gold uppercase">Address</p>
                {restaurant.address.lines.map((line) => (
                  <p key={line} className="text-ink">{line}</p>
                ))}
                <p className="mt-2 text-sm leading-relaxed text-muted">{restaurant.address.note}</p>
              </div>
            </div>
            <div className="flex gap-4">
              <Phone className="mt-1 text-gold" size={18} />
              <div>
                <p className="text-[0.68rem] tracking-[0.22em] text-gold uppercase">Phone</p>
                <a href={restaurant.phoneHref} className="transition hover:text-gold">{restaurant.phoneDisplay}</a>
                <p className="mt-1 text-sm text-muted">Illustrative number only; calls are not connected.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <Mail className="mt-1 text-gold" size={18} />
              <div>
                <p className="text-[0.68rem] tracking-[0.22em] text-gold uppercase">Email</p>
                <a href={`mailto:${restaurant.email}`} className="transition hover:text-gold">{restaurant.email}</a>
                <p className="mt-1 text-sm text-muted">Illustrative address; form messages are saved, but automated email replies are not configured.</p>
              </div>
            </div>
            <Hours />
          </div>
          <ContactForm />
        </div>
      </section>
      <section className="bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
          {restaurant.mapEmbedUrl ? (
            <iframe
              title="Restaurant map"
              src={restaurant.mapEmbedUrl}
              className="h-80 w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <div className="flex min-h-64 flex-col items-start justify-center border border-dashed border-gold/50 bg-ivory px-6 py-10">
              <p className="text-[0.72rem] tracking-[0.28em] text-gold uppercase">Map</p>
              <p className="mt-3 max-w-xl font-serif text-3xl leading-tight">
                A map appears here once a real address embed is added.
              </p>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
                A verified location will appear here once the restaurant's address is confirmed.
              </p>
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
