import Photo from "./Photo";

export default function PageHero({ image, alt, eyebrow, title, text }) {
  return (
    <section className="relative flex min-h-[56vh] items-end overflow-hidden bg-ink pt-28 md:min-h-[60vh]">
      <Photo
        src={image}
        alt={alt}
        priority
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/30 via-transparent to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/55 to-ink/20" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-20 pb-16 md:px-8 md:pb-20">
        {eyebrow ? (
          <p className="inline-flex items-center gap-3 text-[0.68rem] font-medium tracking-[0.3em] text-gold-soft uppercase">
            <span aria-hidden="true" className="h-px w-8 bg-gold" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-5 max-w-4xl font-serif text-5xl leading-[0.96] text-ivory sm:text-6xl md:text-7xl">
          {title}
        </h1>
        {text ? <p className="mt-5 max-w-2xl text-base leading-relaxed text-ivory/80 md:text-lg">{text}</p> : null}
      </div>
    </section>
  );
}
