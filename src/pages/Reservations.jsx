import { useState } from "react";
import { Link } from "react-router-dom";
import Field, { fieldClass } from "../components/Field";
import Hours from "../components/Hours";
import Page from "../components/Page";
import PageHero from "../components/PageHero";
import ReservationForm from "../components/ReservationForm";
import { useToast } from "../context/ToastContextValue";
import { useSiteContent } from "../hooks/useSiteContent";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";

export default function Reservations() {
  const { restaurant } = useSiteContent();
  const { push } = useToast();
  const [lookupRef, setLookupRef] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [foundBooking, setFoundBooking] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  async function handleLookup(event) {
    event.preventDefault();
    setLookupLoading(true);
    setLookupError("");
    try {
      const params = new URLSearchParams({
        referenceId: lookupRef.trim(),
        email: lookupEmail.trim(),
      });
      const response = await apiRequest(`/reservations/lookup?${params.toString()}`);
      setFoundBooking(response.data.reservation);
    } catch (err) {
      setFoundBooking(null);
      setLookupError(err.message);
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleCancelFound() {
    if (!foundBooking) return;
    if (!window.confirm(`Cancel reservation ${foundBooking.referenceId}?`)) return;
    setCancelling(true);
    setLookupError("");
    try {
      const response = await apiRequest(`/reservations/${foundBooking._id}/cancel`, {
        method: "PUT",
        body: {
          referenceId: foundBooking.referenceId,
          email: foundBooking.email,
        },
      });
      setFoundBooking(response.data.reservation);
      push({ title: "Reservation cancelled", message: response.message });
    } catch (err) {
      setLookupError(err.message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <Page title="Reservations">
      <PageHero
        image="/images/reservation-banner.jpg"
        alt="Set dining tables under warm restaurant lighting"
        eyebrow="Reservations"
        title="Your Table Awaits"
        text="Check real-time table availability, review your booking details, and confirm securely."
      />
      <section className="bg-cream">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-20">
          <div className="space-y-8">
            <div className="h-fit border border-beige bg-ivory p-6 md:p-8">
              <p className="text-[0.68rem] tracking-[0.25em] text-gold uppercase">A table for every occasion</p>
              <p className="mt-3 font-serif text-4xl leading-tight">Evenings at LUMIÈRE</p>
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Whether it is an intimate dinner or a celebration with friends, let us know what would make the
                occasion special.
              </p>
              <p className="mt-6 text-sm leading-relaxed text-muted">
                <a href={restaurant.phoneHref} className="transition hover:text-gold">{restaurant.phoneDisplay}</a>
                <br />
                <a href={`mailto:${restaurant.email}`} className="transition hover:text-gold">{restaurant.email}</a>
              </p>
              <div className="mt-8">
                <Hours />
              </div>
            </div>

            <div className="border border-beige bg-ivory p-6 md:p-8">
              <p className="text-[0.68rem] tracking-[0.25em] text-gold uppercase">Manage Booking</p>
              <h2 className="mt-2 font-serif text-2xl text-ink">View or Cancel Reservation</h2>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Enter your Booking ID (e.g. LUM-...) and email address, or{" "}
                <Link to="/account" className="text-ink underline decoration-gold underline-offset-4">
                  sign in to your account
                </Link>.
              </p>
              <form onSubmit={handleLookup} className="mt-4 grid gap-3">
                <Field label="Booking ID">
                  <input
                    required
                    value={lookupRef}
                    onChange={(e) => setLookupRef(e.target.value)}
                    placeholder="LUM-20261207-XXXXXX"
                    className={fieldClass}
                  />
                </Field>
                <Field label="Email Address">
                  <input
                    required
                    type="email"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={fieldClass}
                  />
                </Field>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="bg-ink px-5 py-3 text-[0.68rem] tracking-[0.18em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:opacity-60"
                >
                  {lookupLoading ? "Looking up…" : "Find Reservation"}
                </button>
              </form>
              {lookupError ? <p className="mt-3 text-xs text-red-700" role="alert">{lookupError}</p> : null}
              {foundBooking ? (
                <div className="mt-4 rounded-lg border border-beige bg-cream p-4 text-xs space-y-1.5">
                  <p className="font-mono font-semibold text-ink">{foundBooking.referenceId}</p>
                  <p>{foundBooking.tableTypeName} · {foundBooking.numberOfGuests} guests</p>
                  <p>{new Date(foundBooking.reservationDate).toLocaleDateString("en-IN")} at {foundBooking.reservationTime}</p>
                  <p>Status: <strong>{foundBooking.status}</strong> · Payment: <strong>{foundBooking.paymentStatus}</strong> ({formatPrice(foundBooking.paymentAmount)})</p>
                  {["Pending", "Confirmed"].includes(foundBooking.status) ? (
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={() => void handleCancelFound()}
                      className="mt-2 inline-block text-red-700 underline decoration-red-300 underline-offset-4 disabled:opacity-50"
                    >
                      {cancelling ? "Cancelling…" : "Cancel this reservation"}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
          <ReservationForm />
        </div>
      </section>
    </Page>
  );
}
