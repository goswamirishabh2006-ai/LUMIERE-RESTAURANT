import Page from "../components/Page";
import PageHero from "../components/PageHero";

const sections = [
  {
    title: "Demo website",
    body: "LUMIÈRE is a concept restaurant website. Menu items, prices, hours, address, phone number, and email are illustrative until the operator replaces them with verified business information.",
  },
  {
    title: "Reservations and messages",
    body: "A reservation submission is a request, not a confirmed booking. When the backend is configured, reservation and contact details are stored in MongoDB. Automated email delivery is not configured by default. Newsletter sign-ups are stored, but no newsletter delivery service is connected.",
  },
  {
    title: "Menu and prices",
    body: "Prices shown in Indian rupees may be placeholders. Confirm current prices, availability, ingredients, and allergen information directly with the operating restaurant.",
  },
  {
    title: "Before a real launch",
    body: "The operating restaurant must replace this starter text with its own conditions, including cancellation rules, allergen information, contact details, and applicable policies.",
  },
];

export default function Terms() {
  return (
    <Page title="Terms & Conditions">
      <PageHero
        image="/images/private-dining.jpg"
        alt="Elegant seating in a restaurant dining room"
        eyebrow="Legal"
        title="Terms & Conditions"
        text="Starter terms for this concept restaurant website."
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
