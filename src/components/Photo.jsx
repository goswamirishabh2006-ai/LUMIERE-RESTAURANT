import { useState } from "react";

export default function Photo({ src, alt, className = "", priority = false }) {
  const [loadedSrc, setLoadedSrc] = useState("");
  const [failedSrc, setFailedSrc] = useState("");
  const loaded = loadedSrc === src;

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt || "Image unavailable"}
        className={`flex items-center justify-center bg-beige px-6 py-8 text-center text-sm text-stone ${className}`}
      >
        {alt || "Image unavailable"}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      className={`${className} transition-opacity duration-700 ${loaded ? "opacity-100" : "opacity-0"}`}
    />
  );
}
