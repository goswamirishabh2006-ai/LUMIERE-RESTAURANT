export default function SectionHeading({
  eyebrow,
  title,
  text,
  align = "center",
  light = false,
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
      {eyebrow ? (
        <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">{eyebrow}</p>
      ) : null}
      <h2
        className={`mt-3 font-serif text-4xl leading-[1.02] md:text-5xl ${light ? "text-ivory" : "text-ink"}`}
      >
        {title}
      </h2>
      <span
        aria-hidden="true"
        className={`mt-5 block h-px w-12 bg-gold/70 ${
          align === "center" ? "mx-auto" : ""
        }`}
      />
      {text ? (
        <p className={`mt-4 text-base leading-relaxed ${light ? "text-ivory/75" : "text-muted"}`}>
          {text}
        </p>
      ) : null}
    </div>
  );
}
