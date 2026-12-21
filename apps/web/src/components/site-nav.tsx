"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Arrow, ChatIcon } from "./icon";
import { copy, type Locale, type Settings } from "@/lib/content";
import { loaderFor } from "@/lib/media";
const onHistory = (change: () => void) => {
  window.addEventListener("popstate", change);
  return () => window.removeEventListener("popstate", change);
};
export function SiteNav({
  locale,
  settings,
}: {
  locale: Locale;
  settings: Settings;
}) {
  // The query is read in the browser, so the pages can be served ready-made.
  const search = useSyncExternalStore(onHistory, () => location.search, () => "");
  const path = usePathname(),
    t = copy[locale],
    header = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    [dark, setDark] = useState(false),
    [hidden, setHidden] = useState(false);
  const other = locale === "en" ? "es" : "en";
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  // Follow the section under the bar: light text on dark scenes, hide while reading down.
  useEffect(() => {
    const bar = header.current;
    if (!bar) return;
    let frame = 0;
    let last = window.scrollY;
    let zones: { el: HTMLElement; top: number; bottom: number }[] = [];
    // Where each scene sits on the page, measured once: scrolling then only compares numbers.
    const measure = () => {
      zones = Array.from(document.querySelectorAll<HTMLElement>("[data-header]")).map((el) => {
        const box = el.getBoundingClientRect();
        const top = box.top + window.scrollY;
        return { el, top, bottom: top + box.height };
      });
      update();
    };
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const line = y + bar.offsetHeight / 2;
      let scene: HTMLElement | null = null;
      for (const zone of zones) if (line >= zone.top && line < zone.bottom) scene = zone.el;
      setDark(scene?.dataset.header === "dark");
      if (y > 220 && y > last + 4) setHidden(true);
      else if (y < last - 4 || y <= 220) setHidden(false);
      last = y;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    measure();
    // Sections that size themselves from media settle after hydration.
    const settle = window.setTimeout(measure, 400);
    const sizes = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(measure);
    });
    sizes.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      sizes.disconnect();
      window.removeEventListener("scroll", schedule);
    };
  }, [path]);
  useEffect(() => {
    dialog.current?.close();
  }, [path]);
  const links = [
    ["work", "/" + locale + "/work"],
    ["services", "/" + locale + "/services"],
    ["studio", "/" + locale + "/studio"],
    ["contact", "/" + locale + "/contact"],
  ] as const;
  return (
    <>
      <a className="skip-link" href="#main">
        {locale === "en" ? "Skip to content" : "Saltar al contenido"}
      </a>
      <header
        ref={header}
        className={"site-header" + (dark ? " on-dark" : " on-light") + (hidden ? " is-hidden" : "")}
      >
        <div className="nav-pill">
          <Link className="wordmark" href={"/" + locale} aria-label={settings.brand + " " + t.home}>
            {settings.logo ? (
              <Image src={settings.logo} {...loaderFor(settings.logo)} width={110} height={46} alt={settings.brand} />
            ) : (
              <>
                <span className="pearl" aria-hidden="true" />
                <b>HASS</b>
                <small>STUDIO</small>
              </>
            )}
          </Link>
          <nav className="desktop-nav" aria-label="Main">
            {links.slice(0, 3).map(([k, href]) => (
              <Link key={k} className={path.startsWith(href) ? "active" : ""} href={href}>
                {t[k]}
              </Link>
            ))}
          </nav>
          <button className="menu-button" aria-label={t.menu} onClick={() => dialog.current?.showModal()}>
            <span />
            <span />
          </button>
        </div>
        <div className="header-right">
          <Link
            className="language-switch header-lang"
            href={path.replace(/^\/(en|es)/, "/" + other) + search}
            aria-label={other === "es" ? "Cambiar a español" : "Switch to English"}
          >
            <span className={locale === "en" ? "current" : ""}>EN</span>
            <i>/</i>
            <span className={locale === "es" ? "current" : ""}>ES</span>
          </Link>
          <Link className="nav-cta" href={"/" + locale + "/contact"}>
            <span>{t.talk}</span>
            <i>
              <ChatIcon />
            </i>
          </Link>
        </div>
      </header>
      <dialog ref={dialog} className="mobile-menu">
        <div className="menu-top">
          <span>HASS STUDIO</span>
          <button onClick={() => dialog.current?.close()} aria-label={t.close}>
            ×
          </button>
        </div>
        <nav>
          {links.map(([k, href], i) => (
            <Link key={k} href={href} onClick={() => dialog.current?.close()}>
              <small>0{i + 1}</small>
              {t[k]}
              <Arrow diagonal />
            </Link>
          ))}
        </nav>
        <div className="menu-foot">
          <Link className="pill menu-cta" href={"/" + locale + "/contact"} onClick={() => dialog.current?.close()}>
            {t.talk} <ChatIcon />
          </Link>
          <Link
            className="language-switch"
            href={path.replace(/^\/(en|es)/, "/" + other) + search}
            aria-label={other === "es" ? "Cambiar a español" : "Switch to English"}
          >
            <span className={locale === "en" ? "current" : ""}>EN</span>
            <i>/</i>
            <span className={locale === "es" ? "current" : ""}>ES</span>
          </Link>
        </div>
        <p>{settings.name}</p>
      </dialog>
    </>
  );
}
