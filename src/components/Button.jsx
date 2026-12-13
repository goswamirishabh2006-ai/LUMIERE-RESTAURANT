import { Link } from "react-router-dom";

const variants = {
  gold: "bg-gold text-ink shadow-sm hover:bg-[#c6a36e]",
  light: "bg-ivory text-ink hover:bg-white",
  outline:
    "border border-current bg-transparent hover:border-ivory hover:bg-ivory hover:text-ink",
  outlineDark: "border border-ink/20 bg-transparent text-ink hover:border-gold hover:text-gold",
};

export default function Button({
  to,
  href,
  variant = "gold",
  className = "",
  children,
  ...props
}) {
  const classes = `inline-flex min-h-12 items-center justify-center gap-2 px-6 py-3.5 text-center text-[0.7rem] font-medium tracking-[0.18em] uppercase transition duration-300 motion-safe:hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
}
