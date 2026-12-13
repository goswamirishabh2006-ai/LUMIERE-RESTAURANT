import { useState } from "react";
import { useToast } from "../context/ToastContextValue";
import { apiRequest, ApiError } from "../utils/api";
import { validateContact } from "../utils/validate";
import Field, { fieldClass } from "./Field";

const empty = { name: "", email: "", subject: "", message: "" };

export default function ContactForm() {
  const { push } = useToast();
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function update(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setSent(false);
    setSubmitError("");
  }

  async function onSubmit(event) {
    event.preventDefault();
    const nextErrors = validateContact(values);
    setErrors(nextErrors);
    setSubmitError("");
    if (Object.keys(nextErrors).length) {
      push({ title: "Check the form", message: "The message still needs a few details." });
      return;
    }
    setSubmitting(true);
    try {
      const response = await apiRequest("/contact", {
        method: "POST",
        body: {
          ...values,
          name: values.name.trim(),
          email: values.email.trim(),
          subject: values.subject.trim(),
          message: values.message.trim(),
        },
      });
      setSent(true);
      setValues(empty);
      setErrors({});
      push({ title: "Message received", message: response.message });
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(Object.fromEntries(error.validationErrors.map(({ field, message }) => [field, message])));
      }
      setSubmitError(error.message);
      push({ title: "Message not sent", message: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div id="message" className="surface-card p-6 md:p-8">
      {sent ? (
        <p className="mt-5 border border-gold/40 bg-cream px-4 py-4 text-sm leading-relaxed" role="status">
          Your message has been saved. Automatic email delivery is not configured yet, so please call the restaurant
          for an urgent response.
        </p>
      ) : null}
      {submitError ? <p className="mt-5 text-sm text-red-700" role="alert">{submitError}</p> : null}
      <form className="mt-6 grid gap-5" onSubmit={onSubmit} noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" error={errors.name}>
            <input name="name" value={values.name} onChange={update} autoComplete="name" maxLength={80} className={fieldClass} />
          </Field>
          <Field label="Email" error={errors.email}>
            <input
              name="email"
              type="email"
              value={values.email}
              onChange={update}
              autoComplete="email"
              inputMode="email"
              maxLength={120}
              className={fieldClass}
            />
          </Field>
        </div>
        <Field label="Subject" error={errors.subject}>
          <input name="subject" value={values.subject} onChange={update} maxLength={120} className={fieldClass} />
        </Field>
        <Field label="Message" error={errors.message}>
          <textarea name="message" rows={6} value={values.message} onChange={update} maxLength={800} className={fieldClass} />
        </Field>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center bg-ink px-6 py-3.5 text-[0.72rem] tracking-[0.22em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:cursor-wait disabled:opacity-70"
        >
          {submitting ? "Sending…" : "Send Message"}
        </button>
      </form>
    </div>
  );
}
