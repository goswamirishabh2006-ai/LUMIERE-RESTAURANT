import MenuBrowser from "../components/MenuBrowser";
import Page from "../components/Page";
import PageHero from "../components/PageHero";

export default function Menu() {
  return (
    <Page title="Menu">
      <PageHero
        image="/images/pasta.jpg"
        alt="A bowl of creamy pasta finished with herbs"
        eyebrow="The menu"
        title="A Menu to Savour"
        text="Explore the collection by course and discover a new favourite for the table."
      />
      <section className="bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
          <MenuBrowser />
        </div>
      </section>
    </Page>
  );
}
