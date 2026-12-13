import { useSiteContent } from "../hooks/useSiteContent";
import Button from "../components/Button";
import GalleryGrid from "../components/GalleryGrid";
import Hours from "../components/Hours";
import Newsletter from "../components/Newsletter";
import Page from "../components/Page";
import Photo from "../components/Photo";
import ReservationForm from "../components/ReservationForm";
import Reveal from "../components/Reveal";
import SectionHeading from "../components/SectionHeading";
import AboutPreview from "../components/home/AboutPreview";
import ChefsSpecial from "../components/home/ChefsSpecial";
import Hero from "../components/home/Hero";
import SignatureMenu from "../components/home/SignatureMenu";
import Testimonials from "../components/home/Testimonials";
import WhyChooseUs from "../components/home/WhyChooseUs";

export default function Home() {
  const { galleryImages, restaurant, settings } = useSiteContent();

  return (
    <Page>
      <Hero />
      {settings?.announcement ? (
        <div className="border-b border-gold/30 bg-ink px-5 py-3 text-center text-xs tracking-[0.16em] text-gold-soft uppercase">
          {settings.announcement}
        </div>
      ) : null}
      <AboutPreview />
      <SignatureMenu />
      <ChefsSpecial />
      <WhyChooseUs />
      <section className="bg-ivory">
        <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
          <Reveal>
            <SectionHeading
              eyebrow="Gallery"
              title="Light, linen, and the plate"
              text="A short look through the dining room, the kitchen, and the food."
            />
          </Reveal>
          <div className="mt-10">
            <GalleryGrid images={galleryImages.slice(0, 6)} />
          </div>
          <div className="mt-10 text-center">
            <Button to="/gallery" variant="outlineDark">
              View the Gallery
            </Button>
          </div>
        </div>
      </section>
      <Testimonials />
      <section className="relative overflow-hidden bg-ink">
        <Photo
          src="/images/reservation-banner.jpg"
          alt="Restaurant tables set with glassware under warm evening light"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="relative mx-auto grid max-w-6xl items-start gap-10 px-5 py-20 md:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:py-28">
          <Reveal>
            <SectionHeading
              align="left"
              light
              eyebrow="Reservations"
              title="Make an evening of it"
              text="Choose a date, gather your favourite people, and let us take care of the details."
            />
            <p className="mt-6 text-sm leading-relaxed text-ivory/70">{restaurant.address.lines.join(", ")}</p>
          </Reveal>
          <ReservationForm />
        </div>
      </section>
      <section className="bg-cream">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:px-8 lg:grid-cols-2 lg:py-28">
          <Reveal>
            <SectionHeading
              align="left"
              eyebrow="Visit"
              title="Join us around the table"
              text="From a leisurely lunch to a candlelit dinner, there is always time to savour the moment."
            />
          </Reveal>
          <Reveal delay={0.08}>
            <Hours />
          </Reveal>
        </div>
      </section>
      <section className="bg-ivory">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:px-8 lg:grid-cols-2">
          <Photo
            src="/images/private-dining.jpg"
            alt="An elegant restaurant dining room with banquettes"
            className="aspect-[4/3] w-full object-cover"
          />
          <div>
            <SectionHeading
              align="left"
              eyebrow="Contact"
              title="We would love to hear from you"
              text="Planning a visit or a special occasion? Our team is here to help make it memorable."
            />
            <ul className="mt-6 space-y-2 text-sm text-muted">
              <li>{restaurant.phoneDisplay}</li>
              <li>{restaurant.email}</li>
              <li>{restaurant.address.lines.join(", ")}</li>
            </ul>
            <Button to="/contact" variant="outlineDark" className="mt-8">
              Contact Us
            </Button>
          </div>
        </div>
      </section>
      <Newsletter />
    </Page>
  );
}
