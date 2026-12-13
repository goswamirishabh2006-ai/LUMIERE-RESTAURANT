import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useSiteContent } from "../../hooks/useSiteContent";
import { apiRequest } from "../../utils/api";
import DemoNote from "../DemoNote";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";

export default function Testimonials() {
  const { testimonials } = useSiteContent();
  const [approvedReviews, setApprovedReviews] = useState([]);

  useEffect(() => {
    let active = true;
    apiRequest("/reviews?limit=4")
      .then((response) => {
        if (active && Array.isArray(response.data?.reviews)) {
          setApprovedReviews(response.data.reviews);
        }
      })
      .catch(() => {
        // Optional live approved reviews; fall back quietly to curated preview notes.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="bg-ivory">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 lg:py-28">
        <Reveal>
          <SectionHeading
            eyebrow="Guest notes"
            title="Words from the table"
            text="A few reflections on the kind of moments we hope every visit inspires."
          />
        </Reveal>
        {approvedReviews.length > 0 ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {approvedReviews.map((review, index) => {
              const initials = (review.customerName || "G")
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0]?.toUpperCase() || "")
                .join("");
              return (
                <Reveal key={review._id} delay={index * 0.05} className="rounded-xl border border-gold/40 bg-cream p-7 shadow-sm transition-transform duration-300 hover:-translate-y-1">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <span
                        className="flex h-12 w-12 items-center justify-center rounded-full border border-gold font-serif text-lg text-gold"
                        aria-hidden="true"
                      >
                        {initials}
                      </span>
                      <div>
                        <p className="font-serif text-2xl">{review.customerName}</p>
                        <p className="text-xs tracking-wide text-gold uppercase">Verified guest review</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-1 text-gold" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, star) => (
                      <Star
                        key={star}
                        size={14}
                        fill={star < review.rating ? "currentColor" : "none"}
                        strokeWidth={1.4}
                      />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-muted">{review.review}</p>
                </Reveal>
              );
            })}
          </div>
        ) : null}
        <div className="mx-auto mt-10 max-w-2xl">
          <DemoNote>
            These preview notes are illustrative sample copy. Approved guest reviews submitted through accounts appear above.
          </DemoNote>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {testimonials.map((note, index) => (
            <Reveal key={note.name} delay={index * 0.05} className="rounded-xl border border-beige bg-cream p-7 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-gold font-serif text-lg text-gold"
                  aria-hidden="true"
                >
                  {note.initials}
                </span>
                <div>
                  <p className="font-serif text-2xl">{note.name}</p>
                  <p className="text-xs tracking-wide text-stone uppercase">Sample guest</p>
                </div>
              </div>
              <div className="mt-4 flex gap-1 text-gold" aria-label={`${note.rating} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, star) => (
                  <Star
                    key={star}
                    size={14}
                    fill={star < note.rating ? "currentColor" : "none"}
                    strokeWidth={1.4}
                  />
                ))}
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted">{note.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
