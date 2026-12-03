"use client";

import { useEffect, useRef } from "react";
import { animate, useMotionValue, useTransform } from "framer-motion";

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  className?: string;
  formatter?: (value: number) => string;
}

/**
 * Counts up from 0 to `value` whenever it mounts or enters the viewport.
 */
export function AnimatedNumber({
  value,
  duration = 0.9,
  className,
  formatter = (v) => Math.round(v).toLocaleString(),
}: AnimatedNumberProps) {
  const motionValue = useMotionValue(0);
  const rounded = useTransform(motionValue, (latest) => formatter(latest));
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Instantly jump to 0 first, then animate up to the target value
    motionValue.set(0);
    const controls = animate(motionValue, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
    });
    return controls.stop;
  }, [value, duration, motionValue]);

  useEffect(() => {
    return rounded.on("change", (latest) => {
      if (spanRef.current) spanRef.current.textContent = latest;
    });
  }, [rounded]);

  return (
    <span ref={spanRef} className={className}>
      {formatter(0)}
    </span>
  );
}