"use client";
import { useEffect, useRef } from "react";
import { ContactForm, type FormField, type FormMood } from "./contact-form";
import { Mascot, SAYINGS, type MascotHandle } from "./mascot";
import type { Locale } from "@/lib/content";

/**
 * The contact desk: Hassi at its laptop on top of the form. It waves and
 * writes hello into its bubble (a slip of the finger and all), then types
 * along while the form is filled in: it greets the visitor by name, loves the
 * service they pick, worries when something is missing, curls up into a ball
 * while the message goes and cheers when it has arrived.
 */
export function ContactDesk({
  locale,
  services,
  email,
  whatsapp,
}: {
  locale: Locale;
  services: string[];
  email: string;
  whatsapp: string;
}) {
  const words = SAYINGS[locale];
  const pet = useRef<MascotHandle>(null);
  const idea = useRef(false);
  const name = useRef("");
  const greeted = useRef("");
  const nameTimer = useRef(0);
  const back = useRef(0);

  useEffect(() => {
    const hello = window.setTimeout(() => {
      pet.current?.wave(1700);
      pet.current?.feel("happy", 1300);
    }, 450);
    // The form has already said whether an idea came along from the opening.
    const write = window.setTimeout(() => void pet.current?.write(idea.current ? words.idea : words.contact, { hold: 6000 }), 1500);
    return () => {
      window.clearTimeout(hello);
      window.clearTimeout(write);
      window.clearTimeout(nameTimer.current);
      window.clearTimeout(back.current);
    };
  }, [words]);

  const mood = (m: FormMood, field?: FormField, value = "") => {
    const p = pet.current;
    if (!p) return;
    if (m === "typing") {
      if (!field) {
        p.rest("listen");
        return;
      }
      p.key();
      if (field === "name") {
        name.current = value.trim().split(/\s+/)[0] ?? "";
        window.clearTimeout(nameTimer.current);
        nameTimer.current = window.setTimeout(() => {
          const first = name.current;
          if (first.length < 2 || first === greeted.current) return;
          greeted.current = first;
          p.say(words.nice(first), 2600);
          p.feel("happy", 1400);
          p.burst("sparks", 4);
        }, 1100);
      } else if (field === "message") {
        p.react(value);
      } else if (field === "service" && value) {
        p.say(words.service, 1800);
        p.feel("love", 1500);
        p.burst("hearts", 4);
      }
    } else if (m === "rest") p.rest("idle");
    else if (m === "missing") {
      p.feel("oops", 1700);
      p.kick(2.2);
      p.say(words.missing, 2000);
    } else if (m === "sending") {
      p.laptop(false);
      p.curl(true);
      p.say(words.sending, 20000);
    } else if (m === "sent") {
      p.curl(false);
      p.rest("idle");
      p.cheer(2400);
      p.feel("love", 3200, ["happy", 1500]);
      p.burst("hearts", 9);
      p.say(words.sent(name.current), 3600);
      back.current = window.setTimeout(() => pet.current?.laptop(true), 4400);
    } else {
      p.curl(false);
      p.rest("idle");
      p.feel("sad", 3400);
      p.say(words.error, 3000);
      back.current = window.setTimeout(() => pet.current?.laptop(true), 3600);
    }
  };

  return (
    <div className="desk">
      <div className="desk-pet">
        <Mascot ref={pet} locale={locale} side="center" bob={false} />
      </div>
      <div className="contact-sheet">
        <ContactForm
          locale={locale}
          services={services}
          email={email}
          whatsapp={whatsapp}
          onMood={mood}
          onIdea={() => {
            idea.current = true;
          }}
        />
      </div>
    </div>
  );
}
