"use client";

import { useEffect, useState } from "react";

export function useClock() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    const tick = () => { if (active) setNow(Date.now()); };
    queueMicrotask(tick);
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", tick); };
  }, []);
  return now;
}
