import Page from "../components/Page";
import PageHero from "../components/PageHero";

const sections = [
  {
    title: "About this notice",
    body: "LUMIÈRE is a concept restaurant website and this notice is starter copy, not legal advice or a substitute for the operating restaurant’s final privacy policy. The restaurant name and contact details shown on the site are illustrative.",
  },
  {
    title: "Information submitted through forms",
    body: "When the backend is configured, reservation requests store your name, email, phone number, requested date and time, guest count, and optional notes in MongoDB. Contact forms store your name, email, subject, and message. Newsletter sign-ups store your email address. Do not submit real personal information until the site operator has provided a final privacy notice and confirmed the service is ready.",
  },
  {
    title: "Access, delivery, and retention",
    body: "Authorized site administrators can access submitted records through the backend. Automated email delivery is not configured by default, so submitting a form does not mean an email reply will be sent. The restaurant operator must set and publish its own retention, deletion, and contact procedures before launch.",
  },
  {
    title: "Photos and third parties",
    body: "Photographs on this concept site come from Unsplash. A map and social links are not connected until the operator configures real business details and URLs.",
  },
];

export default function Privacy() {
  return (
    <Page title="Privacy Policy">
      <PageHero
        image="/images/dining-experience.jpg"
        alt="A quiet restaurant interior"
        eyebrow="Legal"
        title="Privacy Policy"
        text="Starter information about data submitted through this concept website."
      />
      <section className="bg-ivory">
        <div className="mx-auto max-w-3xl px-5 py-16 md:px-8 md:py-20">
          <div className="surface-card divide-y divide-beige px-6 md:px-10">
            {sections.map((section) => (
              <article key={section.title} className="py-7 first:pt-8 last:pb-8">
                <h2 className="font-serif text-3xl">{section.title}</h2>
                <p className="mt-3 text-base leading-relaxed text-muted">{section.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </Page>
  );
}
