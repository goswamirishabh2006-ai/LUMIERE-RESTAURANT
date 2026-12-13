import GalleryGrid from "../components/GalleryGrid";
import { useSiteContent } from "../hooks/useSiteContent";
import Page from "../components/Page";
import PageHero from "../components/PageHero";

export default function Gallery() {
  const { galleryImages } = useSiteContent();

  return (
    <Page title="Gallery">
      <PageHero
        image="/images/dining-experience.jpg"
        alt="A restaurant interior prepared for evening service"
        eyebrow="Gallery"
        title="The room and the plate"
        text="Open any photograph. Use the arrows or the keyboard to move through the set."
      />
      <section className="bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
          <GalleryGrid images={galleryImages} />
        </div>
      </section>
    </Page>
  );
}
