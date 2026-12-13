import { useEffect, useState } from "react";
import { Check, Copy, Sparkles, Tag } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Page from "../components/Page";
import PageHero from "../components/PageHero";
import { useToast } from "../context/ToastContextValue";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";

export default function Offers() {
  const navigate = useNavigate();
  const { push } = useToast();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/offers")
      .then((res) => {
        if (active) setOffers(res.data.offers || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function applyOffer(offer) {
    if (offer.code) {
      try {
        window.sessionStorage.setItem("lumiere_promo_code", offer.code);
        navigator.clipboard?.writeText(offer.code).catch(() => {});
      } catch {
        // Ignore storage errors.
      }
      setCopiedCode(offer.code);
      push({
        title: `Code ${offer.code} saved`,
        message:
          offer.discountType === "experience"
            ? "Mention this code in your special requests when booking a table."
            : "This promo code will be ready for you at checkout.",
      });
      window.setTimeout(() => setCopiedCode(""), 2000);
    }
  }

  return (
    <Page title="Offers & Privileges">
      <PageHero
        image="/images/dining-experience.jpg"
        alt="Evening dining table at LUMIÈRE with warm lighting"
        eyebrow="Seasonal Privileges"
        title="Curated Dining Offers"
        text="Seasonal privileges for online orders and private dining experiences, verified directly at checkout."
      />
      <section className="bg-cream px-5 py-16 md:px-8 md:py-20">
        <div className="mx-auto max-w-6xl">
          {loading ? (
            <p className="border border-beige bg-ivory p-8 text-center text-sm text-muted" role="status">
              Loading current offers…
            </p>
          ) : error ? (
            <p className="border border-red-300 bg-red-50 p-6 text-sm text-red-800" role="alert">
              {error}
            </p>
          ) : offers.length === 0 ? (
            <div className="surface-card p-10 text-center">
              <p className="font-serif text-3xl text-ink">No active offers at the moment</p>
              <p className="mt-3 text-sm text-muted">Explore our seasonal menu or book an evening table.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link to="/menu" className="bg-ink px-6 py-3 text-xs tracking-[0.18em] text-ivory uppercase">
                  Browse Menu
                </Link>
                <Link to="/reservations" className="border border-ink px-6 py-3 text-xs tracking-[0.18em] text-ink uppercase">
                  Reserve a Table
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {offers.map((offer) => {
                const isExperience = offer.discountType === "experience";
                return (
                  <article
                    key={offer._id}
                    className="surface-card flex flex-col justify-between rounded-xl border border-beige/90 p-7 transition hover:border-gold/60"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 bg-ink px-3 py-1 text-[0.62rem] tracking-[0.18em] text-gold-soft uppercase">
                          <Sparkles size={12} /> {offer.badge || (isExperience ? "Dine-In" : "Online Offer")}
                        </span>
                        {offer.discountType === "percent" && offer.discountValue > 0 ? (
                          <span className="font-serif text-xl text-gold">{offer.discountValue}% OFF</span>
                        ) : offer.discountType === "flat" && offer.discountValue > 0 ? (
                          <span className="font-serif text-xl text-gold">{formatPrice(offer.discountValue)} OFF</span>
                        ) : null}
                      </div>
                      <h2 className="mt-5 font-serif text-3xl leading-snug text-ink">{offer.title}</h2>
                      {offer.subtitle ? <p className="mt-2 text-sm font-medium text-gold">{offer.subtitle}</p> : null}
                      <p className="mt-4 text-sm leading-relaxed text-muted">{offer.description}</p>
                      <div className="mt-5 space-y-1 text-xs text-stone">
                        {offer.minOrderAmount > 0 ? (
                          <p>Minimum order: {formatPrice(offer.minOrderAmount)}</p>
                        ) : null}
                        {offer.maxDiscount > 0 && offer.discountType === "percent" ? (
                          <p>Maximum savings: {formatPrice(offer.maxDiscount)}</p>
                        ) : null}
                        {offer.validUntil ? (
                          <p>Valid until: {new Date(offer.validUntil).toLocaleDateString("en-IN")}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-6 border-t border-beige pt-5">
                      {offer.code ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-gold/70 bg-cream px-4 py-2.5">
                          <span className="inline-flex items-center gap-2 font-mono text-sm font-semibold tracking-wider text-ink">
                            <Tag size={14} className="text-gold" /> {offer.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => applyOffer(offer)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-gold uppercase transition hover:text-ink"
                          >
                            {copiedCode === offer.code ? <Check size={14} /> : <Copy size={14} />}
                            {copiedCode === offer.code ? "Saved" : "Use Code"}
                          </button>
                        </div>
                      ) : null}
                      <div className="mt-4 flex gap-2">
                        {isExperience ? (
                          <Link
                            to="/reservations"
                            className="inline-flex flex-1 items-center justify-center bg-ink px-4 py-3 text-[0.68rem] tracking-[0.18em] text-ivory uppercase transition hover:bg-gold hover:text-ink"
                          >
                            Reserve Table
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              applyOffer(offer);
                              navigate("/menu");
                            }}
                            className="inline-flex flex-1 items-center justify-center bg-ink px-4 py-3 text-[0.68rem] tracking-[0.18em] text-ivory uppercase transition hover:bg-gold hover:text-ink"
                          >
                            Order With Offer
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
