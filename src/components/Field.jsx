import { cloneElement } from "react";

export const fieldClass =
  "w-full border border-beige bg-white px-4 py-3 text-sm text-ink shadow-[0_1px_2px_rgba(20,18,16,0.03)] outline-none transition placeholder:text-stone/70 focus:border-gold focus-visible:ring-2 focus-visible:ring-gold/15 disabled:cursor-not-allowed disabled:bg-cream";

export default function Field({ label, error, children }) {
  const errorId = error && children.props.name ? `${children.props.name}-error` : undefined;
  const control = errorId
    ? cloneElement(children, { "aria-invalid": true, "aria-describedby": errorId })
    : children;

  return (
    <label className="block">
      <span className="mb-2 block text-[0.68rem] tracking-[0.2em] text-stone uppercase">{label}</span>
      {control}
      {error ? (
        <span id={errorId} className="mt-1.5 block text-xs text-[#8c3a32]" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}
