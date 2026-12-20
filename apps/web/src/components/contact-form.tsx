"use client";
import { useEffect, useRef, useState } from "react";
import { Arrow, SendIcon } from "./icon";
import { Sun } from "./cinema";
import { contactSchema, copy, whatsappLink, type Locale } from "@/lib/content";

type State = "idle" | "sending" | "sent" | "error";
/** What the form is going through, for whoever is watching it (Hassi). */
export type FormMood = "typing" | "rest" | "missing" | "sending" | "sent" | "error";
/** The field being written in, when there is one. */
export type FormField = "name" | "email" | "service" | "message";
type Values = { name: string; email: string; service: string; message: string; website: string };

/** A short form: name, email, service and a few words. */
export function ContactForm({
  locale,
  services,
  email,
  whatsapp,
  onMood,
  onIdea,
}: {
  locale: Locale;
  services: string[];
  email: string;
  whatsapp: string;
  onMood?: (mood: FormMood, field?: FormField, value?: string) => void;
  /** An idea arrived from the opening, already written in. */
  onIdea?: () => void;
}) {
  const t = copy[locale];
  const startedAt = useRef(Date.now());
  const [state, setState] = useState<State>("idle");
  const [missing, setMissing] = useState<string[]>([]);
  const [values, setValues] = useState<Values>({ name: "", email: "", service: "", message: "", website: "" });
  // An idea written on the opening arrives already in the message.
  useEffect(() => {
    try {
      const idea = sessionStorage.getItem("hass-idea");
      if (!idea) return;
      sessionStorage.removeItem("hass-idea");
      setValues((v) => (v.message ? v : { ...v, message: idea }));
      onIdea?.();
    } catch {
      /* Storage can be off; the form simply opens empty. */
    }
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (key: keyof Values, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setMissing((list) => list.filter((k) => k !== key));
    if (key !== "website") onMood?.("typing", key, value);
  };
  const draft = () =>
    [
      (locale === "es" ? "Hola, soy " : "Hi, I'm ") + (values.name || "…") + ".",
      values.service && t.yourService + ": " + values.service,
      values.message,
    ]
      .filter(Boolean)
      .join("\n");

  async function submit() {
    const message = { ...values, phone: "", locale, startedAt: startedAt.current };
    const checked = contactSchema.safeParse(message);
    if (!checked.success) {
      setMissing(checked.error.issues.map((issue) => String(issue.path[0])));
      onMood?.("missing");
      return;
    }
    setMissing([]);
    setState("sending");
    onMood?.("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(message),
      });
      setState(response.ok ? "sent" : "error");
      onMood?.(response.ok ? "sent" : "error");
    } catch {
      setState("error");
      onMood?.("error");
    }
  }

  if (state === "sent")
    return (
      <div className="contact-card contact-sent" role="status">
        <Sun className="contact-sent-sun" />
        <span className="eyebrow">{t.sentTitle}</span>
        <h2>
          {t.sentThanks}, <em>{values.name.split(" ")[0]}.</em>
        </h2>
        <p>
          {t.sentText} <b>{values.email}</b>
        </p>
        <button
          type="button"
          className="contact-again"
          onClick={() => {
            startedAt.current = Date.now();
            setValues((v) => ({ ...v, message: "", service: "" }));
            setState("idle");
            onMood?.("rest");
          }}
        >
          {t.again}
        </button>
      </div>
    );

  const invalid = (key: string) => (missing.includes(key) ? " is-missing" : "");

  return (
    <form
      className={"contact-card" + (state === "sending" ? " is-sending" : "")}
      noValidate
      onFocus={() => onMood?.("typing")}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onMood?.("rest");
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <header className="contact-card-head">
        <h2>{t.formTitle}</h2>
        <span>{t.replyTime}</span>
      </header>

      <label className={"contact-field" + invalid("name")}>
        <span>{t.yourName}</span>
        <input
          name="name"
          autoComplete="name"
          maxLength={80}
          value={values.name}
          aria-invalid={missing.includes("name") || undefined}
          onChange={(e) => set("name", e.target.value)}
        />
      </label>
      <label className={"contact-field" + invalid("email")}>
        <span>{t.yourEmail}</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          maxLength={160}
          value={values.email}
          aria-invalid={missing.includes("email") || undefined}
          onChange={(e) => set("email", e.target.value)}
        />
      </label>
      <label className="contact-field is-select">
        <span>{t.yourService}</span>
        <select
          name="service"
          value={values.service}
          className={values.service ? "" : "is-empty"}
          onChange={(e) => set("service", e.target.value)}
        >
          <option value="">{t.chooseService}</option>
          {[...services, t.other].map((service) => (
            <option key={service} value={service}>
              {service}
            </option>
          ))}
        </select>
      </label>
      <label className={"contact-field" + invalid("message")}>
        <span>{t.yourMessage}</span>
        <textarea
          name="message"
          rows={4}
          maxLength={3000}
          placeholder={t.messageHint}
          value={values.message}
          aria-invalid={missing.includes("message") || undefined}
          onChange={(e) => set("message", e.target.value)}
        />
      </label>

      {/* People never see this field; automated senders fill it in. */}
      <input
        className="contact-trap"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={values.website}
        onChange={(e) => set("website", e.target.value)}
      />

      {missing.length > 0 && (
        <p className="contact-note" role="alert">
          {t.checkFields}
        </p>
      )}
      {state === "error" && (
        <p className="contact-note" role="alert">
          {email || whatsapp ? t.formError : t.formRetry}{" "}
          {email && <a href={"mailto:" + email + "?body=" + encodeURIComponent(draft())}>{email}</a>}
          {email && whatsapp && " · "}
          {whatsapp && (
            <a href={whatsappLink(whatsapp, draft())} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          )}
        </p>
      )}

      <button type="submit" className="contact-send" disabled={state === "sending"}>
        <span>{state === "sending" ? t.sending : t.send}</span>
        <SendIcon />
      </button>
      {whatsapp && (
        <a className="contact-alt" href={whatsappLink(whatsapp, draft())} target="_blank" rel="noopener noreferrer">
          {t.orWhatsapp} <Arrow diagonal />
        </a>
      )}
    </form>
  );
}

