"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ContactForm, type FormMood } from "./contact-form";
import { Mascot, SAYINGS, type MascotHandle } from "./mascot";
import { copy, type Locale } from "@/lib/content";

/**
 * The contact desk: the page's title, Burbu, and under it one button that
 * opens the form (name, email, service, a description). Burbu says hello,
 * cheers when the form opens, watches while it is filled in, worries when
 * something is missing and celebrates when the message is sent.
 */
export function ContactDesk({
  locale,
  services,
  email,
  whatsapp,
  children,
}: {
  locale: Locale;
  services: string[];
  email: string;
  whatsapp: string;
  children: ReactNode;
}) {
  const t = copy[locale];
  const words = SAYINGS[locale];
  const pet = useRef<MascotHandle>(null);
  const drop = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Clipped while it opens or closes, free once open, so the sheet's glow shows.
  const [settled, setSettled] = useState(false);
  const typed = useRef(0);

  useEffect(() => {
    if (window.location.hash === "#message") setOpen(true);
    const hello = window.setTimeout(() => pet.current?.say(words.contact, 4600), 900);
    return () => window.clearTimeout(hello);
  }, [words]);

  useEffect(() => {
    if (!open) {
      setSettled(false);
      return;
    }
    const done = window.setTimeout(() => setSettled(true), 720);
    return () => window.clearTimeout(done);
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    const p = pet.current;
    if (!next) {
      p?.feel("wink", 900);
      return;
    }
    p?.kick(2.6);
    p?.feel("happy", 1400);
    p?.burst("sparks", 6);
    p?.say(words.listening, 2200);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(
      () => drop.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" }),
      420,
    );
  };

  const mood = (m: FormMood) => {
    const p = pet.current;
    if (!p) return;
    if (m === "typing") {
      p.rest("listen");
      p.look(0, 1);
      const now = Date.now();
      if (now - typed.current > 2600) {
        typed.current = now;
        p.kick(0.9);
      }
    } else if (m === "rest") p.rest("idle");
    else if (m === "missing") {
      p.feel("oops", 1700);
      p.kick(2.2);
      p.say(words.missing, 2000);
    } else if (m === "sending") {
      p.feel("wow", 20000);
      p.say(words.sending, 20000);
    } else if (m === "sent") {
      p.rest("idle");
      p.feel("love", 3200, ["giggle", 1200]);
      p.kick(3);
      p.burst("hearts", 9);
      p.say(words.sent, 3400);
    } else {
      p.rest("idle");
      p.feel("sad", 3400);
      p.say(words.error, 3000);
    }
  };

  return (
    <div className={"desk" + (open ? " is-open" : "") + (settled ? " is-settled" : "")}>
      <div className="desk-head">{children}</div>
      <div className="desk-pet">
        <Mascot ref={pet} locale={locale} body="css" side="center" />
      </div>
      <button type="button" className="desk-toggle" aria-expanded={open} aria-controls="desk-drop" onClick={toggle}>
        <i aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path
              d="M4.5 6.2c0-1 .8-1.7 1.7-1.7h11.6c1 0 1.7.8 1.7 1.7v8.1c0 1-.8 1.7-1.7 1.7H10l-4.2 3.3c-.5.4-1.3 0-1.3-.6V6.2Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M8.5 9.6h7M8.5 12.6h4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </i>
        <span>{t.message}</span>
        <svg className="desk-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M6 9.5l6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id="desk-drop" ref={drop} className="desk-drop" inert={!open}>
        <div className="desk-drop-in">
          <div className="contact-sheet">
            <ContactForm
              locale={locale}
              services={services}
              email={email}
              whatsapp={whatsapp}
              onMood={mood}
              onIdea={() => setOpen(true)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
