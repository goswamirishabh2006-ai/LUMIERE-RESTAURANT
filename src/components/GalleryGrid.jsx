import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import Photo from "./Photo";

export default function GalleryGrid({ images }) {
  const [index, setIndex] = useState(null);
  const closeRef = useRef(null);
  const reduce = useReducedMotion();
  const open = index !== null;
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") setIndex(null);
      if (event.key === "ArrowRight") setIndex((current) => (current + 1) % images.length);
      if (event.key === "ArrowLeft") {
        setIndex((current) => (current - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, images.length]);

  const active = open ? images[index] : null;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {images.map((image, imageIndex) => (
          <li
            key={`${image.src}-${image.caption}`}
            className={
              image.span === "wide"
                ? "col-span-2"
                : image.span === "tall"
                  ? "md:row-span-2"
                  : ""
            }
          >
            <button
              type="button"
              onClick={() => setIndex(imageIndex)}
              className="group relative block h-full w-full overflow-hidden bg-beige text-left"
              aria-label={`Open image: ${image.caption}`}
            >
              <Photo
                src={image.src}
                alt={image.alt}
                className={`w-full object-cover transition duration-700 group-hover:scale-105 ${
                  image.span === "wide" ? "aspect-[16/10]" : "aspect-[4/5] h-full"
                }`}
              />
              <span className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-transparent opacity-80 transition duration-300 md:opacity-0 md:group-hover:opacity-100" />
              <span className="absolute inset-x-0 bottom-0 p-4 text-sm tracking-wide text-ivory opacity-100 transition duration-300 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100">
                {image.caption}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <AnimatePresence>
        {active ? (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/92 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={active.caption}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            onClick={() => setIndex(null)}
          >
            <button
              ref={closeRef}
              type="button"
              className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center border border-white/20 text-ivory"
              aria-label="Close gallery"
              onClick={() => setIndex(null)}
            >
              <X size={18} />
            </button>
            <button
              type="button"
              className="absolute left-3 flex h-11 w-11 items-center justify-center border border-white/20 text-ivory md:left-6"
              aria-label="Previous image"
              onClick={(event) => {
                event.stopPropagation();
                setIndex((current) => (current - 1 + images.length) % images.length);
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <figure className="max-h-[82vh] max-w-5xl" onClick={(event) => event.stopPropagation()}>
              <img
                src={active.src}
                alt={active.alt}
                className="max-h-[74vh] w-auto max-w-full object-contain"
              />
              <figcaption className="mt-3 text-center text-sm tracking-wide text-ivory/80">
                {active.caption}
                <span className="mt-1 block text-xs text-ivory/50">
                  {index + 1} / {images.length}
                </span>
              </figcaption>
            </figure>
            <button
              type="button"
              className="absolute right-3 flex h-11 w-11 items-center justify-center border border-white/20 text-ivory md:right-6"
              aria-label="Next image"
              onClick={(event) => {
                event.stopPropagation();
                setIndex((current) => (current + 1) % images.length);
              }}
            >
              <ChevronRight size={18} />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
