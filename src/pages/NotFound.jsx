import Button from "../components/Button";
import Page from "../components/Page";

export default function NotFound() {
  return (
    <Page title="Page not found">
      <section className="flex min-h-[70vh] flex-col items-center justify-center bg-ivory px-5 pt-28 text-center">
        <p className="text-[0.72rem] tracking-[0.32em] text-gold uppercase">404</p>
        <h1 className="mt-3 font-serif text-5xl md:text-6xl">This page is not on the menu</h1>
        <p className="mt-4 max-w-md text-muted">We could not find the page you requested.</p>
        <Button to="/" className="mt-8">
          Return Home
        </Button>
      </section>
    </Page>
  );
}
