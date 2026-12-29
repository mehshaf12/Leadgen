"use client";

import { useEffect, useRef, useState } from "react";
import { InstallAppButton } from "./install-button";
import { usePwaInstall } from "./pwa-runtime";

const countKey = "leadgen:install-tab-count";
const installedKey = "leadgen:installed";

export function MobileInstallTab({ menuOpen }: { menuOpen: boolean }) {
  const { installed, prompt } = usePwaInstall();
  const [visible, setVisible] = useState(false);
  const [used, setUsed] = useState(false);
  const tab = useRef<HTMLDivElement>(null);
  const count = useRef(0);

  useEffect(() => {
    const phone = matchMedia("(max-width: 1023px)");
    let known = installed;
    try {
      if (installed) localStorage.setItem(installedKey, "1");
      else if (prompt) localStorage.removeItem(installedKey);
      known = installed || localStorage.getItem(installedKey) === "1";
      count.current = Number(sessionStorage.getItem(countKey)) || 0;
    } catch { /* Storage unavailable: use the in-memory counter. */ }

    let timer: number;
    function hide() {
      const el = tab.current;
      if (el && (el.matches(":focus-within") ||
        (matchMedia("(hover:hover)").matches && el.matches(":hover")))) {
        timer = window.setTimeout(hide, 350);
        return;
      }
      setVisible(false);
      if (count.current < 3) timer = window.setTimeout(show, 15500);
    }
    function show() {
      if (known || menuOpen || used || document.hidden || !phone.matches || count.current >= 3) return;
      count.current++;
      try { sessionStorage.setItem(countKey, String(count.current)); } catch {}
      setVisible(true);
      timer = window.setTimeout(hide, 5620);
    }
    function restart() {
      clearTimeout(timer);
      setVisible(false);
      if (!known && !menuOpen && !used && phone.matches && !document.hidden)
        timer = window.setTimeout(show, 3000);
    }
    restart();
    phone.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    return () => {
      clearTimeout(timer);
      phone.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [installed, prompt, menuOpen, used]);

  function activate() {
    count.current = 3;
    try { sessionStorage.setItem(countKey, "3"); } catch {}
    setUsed(true);
  }
  if (installed) return null;
  return (
    <div ref={tab} className="install-slide" data-show={visible && !menuOpen && !used}>
      <InstallAppButton onClick={activate} />
    </div>
  );
}
