import { useState } from "react";
import { useToast } from "../context/ToastContextValue";
import { apiRequest } from "../utils/api";
import { validateNewsletter } from "../utils/validate";

export default function Newsletter({ variant = "band" }) {
  const { push } = useToast();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const onDark = variant === "band" || variant === "footer";

  async function onSubmit(event) {
    event.preventDefault();
    const nextError = validateNewsletter(email);
    setError(nextError);
    if (nextError) return;
    setSubmitting(true);
    setSuccess("");
    try {
      const response = await apiRequest("/newsletter/subscribe", {
        method: "POST",
        body: { email: email.trim() },
      });
      setEmail("");
      setSuccess(response.message);
      push({ title: "You're subscribed", message: response.message });
    } catch (requestError) {
      setError(requestError.message);
      push({ title: "Subscription not saved", message: requestError.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={variant === "band" ? "bg-charcoal text-ivory" : ""}>
      <div className={variant === "band" ? "mx-auto max-w-6xl px-5 py-20 md:px-8" : ""}>
        <div className={variant === "band" ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
          <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">Newsletter</p>
          <h2 className={`mt-3 font-serif text-4xl leading-tight md:text-5xl ${onDark ? "text-ivory" : "text-ink"}`}>
            Stay Connected with LUMIÈRE
          </h2>
          <p className={`mt-4 text-base leading-relaxed ${onDark ? "text-ivory/70" : "text-muted"}`}>
            Discover our latest menus, exclusive dining experiences, and special offers.
          </p>
          <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-3 sm:flex-row">
            <label className="block flex-1 text-left">
              <span className="sr-only">Email address</span>
              <input
                type="email"
                value={email}
                maxLength={120}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                  setSuccess("");
                }}
                placeholder="Email address"
                autoComplete="email"
                inputMode="email"
                className="w-full border border-white/15 bg-ink/40 px-4 py-3.5 text-sm text-ivory outline-none placeholder:text-ivory/40 focus:border-gold"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="bg-gold px-6 py-3.5 text-[0.72rem] tracking-[0.22em] text-ink uppercase transition hover:bg-[#c6a36e] disabled:cursor-wait disabled:opacity-70"
            >
              {submitting ? "Joining…" : "Subscribe"}
            </button>
          </form>
          {error ? (
            <p className="mt-2 text-left text-xs text-[#f0c2bc] sm:text-center" role="alert">
              {error}
            </p>
          ) : null}
          {success ? <p className={`mt-3 text-xs ${onDark ? "text-ivory/70" : "text-muted"}`} role="status">{success}</p> : null}
          <p className={`mt-3 text-xs ${onDark ? "text-ivory/45" : "text-stone"}`}>
            Subscription details are saved; newsletter email delivery is not configured yet.
          </p>
        </div>
      </div>
    </section>
  );
}
