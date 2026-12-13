export default function DemoNote({ children }) {
  return (
    <p className="border border-gold/40 bg-gold-soft/50 px-4 py-3 text-sm leading-relaxed text-ink/80">
      {children}
    </p>
  );
}
