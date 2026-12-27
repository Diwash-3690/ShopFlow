import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Smooth page transition wrapper:
 * - Subtle compositor-only opacity + translate animation via CSS (zero layout thrash)
 * - Full support for browser View Transitions API when navigated with Link viewTransition
 * - Respects `prefers-reduced-motion: reduce`
 * - Shifts keyboard/screen-reader focus programmatically to the updated page heading
 */
export function PageTransition({ children }) {
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);
  const containerRef = useRef(null);

  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });

    // Mandatory Accessibility Routing: keep keyboard & assistive-tech focus aligned after navigation
    const rafId = requestAnimationFrame(() => {
      const target =
        containerRef.current?.querySelector("h1") ||
        document.querySelector("main h1, main") ||
        containerRef.current;
      if (!target) return;
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
    });

    return () => cancelAnimationFrame(rafId);
  }, [location.pathname]);

  return (
    <div ref={containerRef} key={location.pathname} className="page-transition-shell">
      {children}
    </div>
  );
}

export default PageTransition;
