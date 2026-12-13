import { lazy, Suspense } from "react";
import { AnimatePresence } from "framer-motion";
import { Route, Routes, useLocation } from "react-router-dom";
import BackToTop from "./components/BackToTop";
import CartBar from "./components/CartBar";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import ScrollToTop from "./components/ScrollToTop";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { ToastProvider } from "./context/ToastContext";
import { MenuProvider } from "./context/MenuContext";
import { SiteContentProvider } from "./context/SiteContentContext";
const Admin = lazy(() => import("./pages/Admin"));
const About = lazy(() => import("./pages/About"));
const BookingCheckout = lazy(() => import("./pages/BookingCheckout"));
const Contact = lazy(() => import("./pages/Contact"));
const Checkout = lazy(() => import("./pages/Checkout"));
const FoodDetails = lazy(() => import("./pages/FoodDetails"));
const Gallery = lazy(() => import("./pages/Gallery"));
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Menu = lazy(() => import("./pages/Menu"));
const MenuCategory = lazy(() => import("./pages/MenuCategory"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Offers = lazy(() => import("./pages/Offers"));
const PaymentResult = lazy(() => import("./pages/PaymentResult"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Reservations = lazy(() => import("./pages/Reservations"));
const Terms = lazy(() => import("./pages/Terms"));
const TrackOrder = lazy(() => import("./pages/TrackOrder"));

function RouteLoading() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-ivory px-5 text-center" role="status">
      <p className="font-serif text-2xl text-ink">Loading page…</p>
    </main>
  );
}

function lazyPage(Component, props = {}) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Component {...props} />
    </Suspense>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={lazyPage(Home)} />
        <Route path="/about" element={lazyPage(About)} />
        <Route path="/menu" element={lazyPage(Menu)} />
        <Route path="/menu/category/:category" element={lazyPage(MenuCategory)} />
        <Route path="/menu/:slug" element={lazyPage(FoodDetails)} />
        <Route path="/checkout" element={lazyPage(Checkout)} />
        <Route path="/booking-checkout" element={lazyPage(BookingCheckout)} />
        <Route path="/payment/success" element={lazyPage(PaymentResult, { outcome: "success" })} />
        <Route path="/payment/failed" element={lazyPage(PaymentResult, { outcome: "failed" })} />
        <Route path="/payment/cancelled" element={lazyPage(PaymentResult, { outcome: "cancelled" })} />
        <Route path="/gallery" element={lazyPage(Gallery)} />
        <Route path="/offers" element={lazyPage(Offers)} />
        <Route path="/reservations" element={lazyPage(Reservations)} />
        <Route path="/track-order" element={lazyPage(TrackOrder)} />
        <Route path="/contact" element={lazyPage(Contact)} />
        <Route path="/login" element={lazyPage(Login)} />
        <Route path="/register" element={lazyPage(Login, { initialMode: "register" })} />
        <Route path="/account" element={lazyPage(Login)} />
        <Route path="/privacy" element={lazyPage(Privacy)} />
        <Route path="/terms" element={lazyPage(Terms)} />
        <Route path="/admin" element={lazyPage(Admin)} />
        <Route path="*" element={lazyPage(NotFound)} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <SiteContentProvider>
      <AuthProvider>
        <ToastProvider>
          <CartProvider>
            <MenuProvider>
              <ScrollToTop />
              <Navbar />
              <AnimatedRoutes />
              <CartBar />
              <Footer />
              <BackToTop />
            </MenuProvider>
          </CartProvider>
        </ToastProvider>
      </AuthProvider>
    </SiteContentProvider>
  );
}
