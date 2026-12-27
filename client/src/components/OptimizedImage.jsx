import React, { useState } from "react";
import { Package } from "lucide-react";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://shopflow-2fxx.onrender.com/api"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

function resolveMediaUrl(url) {
  if (!url) return "";
  if (url.startsWith("/api/uploads/")) return `${API_ORIGIN}${url}`;
  return url;
}

function deriveThumbUrl(url) {
  if (!url) return "";
  if (/^\/api\/uploads\/files\/.+\.webp$/i.test(url) && !url.endsWith("-400w.webp")) {
    return `${API_ORIGIN}${url.replace(/\.webp$/i, "-400w.webp")}`;
  }
  return "";
}

/**
 * Performance-first image component:
 * - Native lazy loading (`loading="lazy"`) for below-the-fold images
 * - Explicit `fetchPriority="high"` option ONLY for LCP hero images (never paired with `loading="lazy"`)
 * - Fixed `aspectRatio` + `width`/`height` attributes to guarantee CLS = 0
 * - `<picture>` WebP source + responsive `400w`/`800w` `srcSet` for ShopFlow WebP uploads
 * - Graceful skeleton shimmer & error fallback
 */
export default function OptimizedImage({
  src,
  alt,
  width = 400,
  height = 300,
  aspectRatio,
  className = "",
  containerClassName = "",
  priority = false,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  fallbackIcon = null,
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const resolvedSrc = resolveMediaUrl(src);
  const thumbSrc = deriveThumbUrl(src);
  const isWebp = /\.webp(\?|$)/i.test(resolvedSrc);

  const boxStyle = aspectRatio ? { aspectRatio } : undefined;

  if (!resolvedSrc || failed) {
    return (
      <div
        style={boxStyle}
        className={`w-full h-full bg-slate-100 flex items-center justify-center text-slate-300 ${containerClassName}`}
        aria-hidden="true"
      >
        {fallbackIcon || <Package className="w-8 h-8 text-slate-300" />}
      </div>
    );
  }

  const imgProps = {
    src: resolvedSrc,
    alt: alt || "",
    width,
    height,
    decoding: priority ? "sync" : "async",
    loading: priority ? "eager" : "lazy",
    onLoad: () => setLoaded(true),
    onError: () => setFailed(true),
    className: `${className} transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`,
    ...(priority ? { fetchPriority: "high" } : {}),
  };

  return (
    <div style={boxStyle} className={`relative w-full h-full overflow-hidden bg-slate-100 ${containerClassName}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="skeleton-surface absolute inset-0"
        />
      )}
      {isWebp && thumbSrc ? (
        <picture>
          <source
            type="image/webp"
            srcSet={`${thumbSrc} 400w, ${resolvedSrc} 800w`}
            sizes={sizes}
          />
          <img {...imgProps} />
        </picture>
      ) : (
        <img {...imgProps} />
      )}
    </div>
  );
}
