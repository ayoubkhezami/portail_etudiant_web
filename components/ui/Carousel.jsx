"use client";

import { useRef, useState, useEffect } from "react";
import Icon from "@/components/ui/Icon";

/**
 * Horizontal scroll carousel with arrow controls.
 * Children are laid out in a scrollable row; arrows appear when overflowing.
 */
export default function Carousel({ children }) {
  const trackRef = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  function update() {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return undefined;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [children]);

  function scrollBy(dir) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth * 0.8), behavior: "smooth" });
  }

  return (
    <div className="carousel">
      <button
        className={`carousel-arrow left ${canLeft ? "" : "hidden"}`}
        onClick={() => scrollBy(-1)}
        aria-label="Précédent"
        type="button"
      >
        <Icon name="chevronLeft" size={18} />
      </button>

      <div className="carousel-track" ref={trackRef}>
        {children}
      </div>

      <button
        className={`carousel-arrow right ${canRight ? "" : "hidden"}`}
        onClick={() => scrollBy(1)}
        aria-label="Suivant"
        type="button"
      >
        <Icon name="chevronRight" size={18} />
      </button>
    </div>
  );
}
