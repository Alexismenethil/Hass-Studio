import type { Bilingual, Settings, Category, Work, ContactMessage } from "./schema";
export type { Bilingual, Settings, Category, Work, ContactMessage };
export const locales = ["en", "es"] as const;
export type Locale = (typeof locales)[number];
export const text = (value: Bilingual, locale: Locale) =>
  value[locale] || value.en;
export const whatsappLink = (number: string, message = "") =>
  "https://wa.me/" + number.replace(/\D/g, "") + (message ? "?text=" + encodeURIComponent(message) : "");
/**
 * The fields of a contact message that the server would turn down. These are
 * contactSchema's rules (./schema), written out by hand so the form needs no
 * zod; content.test.ts checks that the two always agree.
 */
const contactEmail =
  /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
export function contactProblems(m: ContactMessage) {
  const within = (v: string, min: number, max: number) => v.length >= min && v.length <= max;
  const checks: [keyof ContactMessage, boolean][] = [
    ["name", within(m.name.trim(), 2, 80)],
    ["email", contactEmail.test(m.email) && m.email.length <= 160],
    ["phone", within(m.phone.trim(), 0, 30) && /^[+0-9 ()-]*$/.test(m.phone.trim())],
    ["service", within(m.service.trim(), 0, 80)],
    ["message", within(m.message.trim(), 10, 3000)],
    ["locale", m.locale === "en" || m.locale === "es"],
    ["website", m.website.length <= 200],
    ["startedAt", Number.isFinite(m.startedAt)],
  ];
  return checks.filter(([, ok]) => !ok).map(([key]) => key);
}
const cloudinary = /^https:\/\/res\.cloudinary\.com\/([\w-]+)\/(image|video)\/upload\/(.+)$/;
export const isVideo = (url: string) =>
  /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(url) ||
  (/^https:\/\/res\.cloudinary\.com\/[\w-]+\/video\/upload\//.test(url) &&
    !/\.(jpe?g|png|webp|avif)(?:[?#]|$)/i.test(url));
export const isCloudinary = (url: string) => cloudinary.test(url);
/** Cloudinary renditions. Uploads request the video ones eagerly, so large files are ready in time. */
export const cloudinaryVideo = "c_limit,q_auto,w_1920";
export const cloudinaryVideoSmall = "c_limit,q_auto,w_960";
export const cloudinaryPoster = "c_limit,q_auto,so_0,w_1600";
export const cloudinaryEager = [cloudinaryVideo + "/mp4", cloudinaryVideoSmall + "/mp4", cloudinaryPoster + "/jpg"].join("|");
export const cloudinaryUrl = (url: string, transformation: string, format?: string) => {
  const match = url.match(cloudinary);
  if (!match) return url;
  const path = format ? match[3].replace(/\.[a-z0-9]+$/i, "") + "." + format : match[3];
  return `https://res.cloudinary.com/${match[1]}/${match[2]}/upload/${transformation}/${path}`;
};
/** A light MP4 for any uploaded video (other hosts are served as uploaded). */
export const videoSource = (url: string) =>
  isCloudinary(url) ? cloudinaryUrl(url, cloudinaryVideo, "mp4") : url;
/** The same for a phone: less than half the bytes, and a lighter job to play. */
export const videoSmall = (url: string) =>
  isCloudinary(url) ? cloudinaryUrl(url, cloudinaryVideoSmall, "mp4") : url;
/** First frame of a Cloudinary video as an image, or "" when none can be made. */
export const videoPoster = (url: string) =>
  isCloudinary(url) && isVideo(url) ? cloudinaryUrl(url, cloudinaryPoster, "jpg") : "";
/** A still that represents any media: the image itself or a video's first frame. */
export const stillOf = (url: string) => (isVideo(url) ? videoPoster(url) : url);
/** Screens shown inside the laptop, in order. Legacy single videos come first. */
export const workMedia = (w: Pick<Work, "video" | "gallery" | "cover">) => {
  const list = [...(w.video ? [w.video] : []), ...w.gallery].filter(Boolean);
  return list.length ? Array.from(new Set(list)) : w.cover ? [w.cover] : [];
};
export const workCover = (w: Pick<Work, "video" | "gallery" | "cover">) =>
  w.cover ||
  workMedia(w).find((m) => !isVideo(m)) ||
  workMedia(w)[0] ||
  "";
export const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
export const pad = (n: number) => String(n).padStart(2, "0");
export const lines = (value: string) => value.split("\n").filter(Boolean);
export const copy = {
  en: {
    work: "Work",
    studio: "Studio",
    contact: "Contact",
    talk: "Let's talk",
    services: "Services",
    service: "Service",
    view: "View",
    drag: "Drag",
    includes: "Includes",
    projects: "Projects",
    selectedWork: "Selected work",
    nextService: "Next service",
    next: "Next project",
    allServices: "All services",
    allWork: "All work",
    live: "Visit website",
    year: "Year",
    scope: "Scope",
    screen: "Screen",
    screens: "screens",
    explore: "Explore",
    exploreProject: "Explore the project",
    liveSite: "Live site",
    concept: "Design study",
    challenge: "The challenge",
    approach: "The approach",
    empty: "New work is taking shape. Come back soon.",
    scroll: "Scroll",
    about: "About the studio",
    hello: "Get in touch",
    links: "Around the internet",
    soon: "Contact details will be available soon.",
    made: "Made with intention.",
    menu: "Menu",
    close: "Close menu",
    home: "Home",
    previous: "Previous",
    following: "Next",
    play: "Play video",
    pause: "Pause video",
    local: "Local time",
    direct: "Direct contact",
    writeWhatsapp: "WhatsApp",
    sendEmail: "Email",
    formTitle: "Tell me about your idea",
    reachDirect: "Or reach me directly",
    replyTime: "I reply within 24 hours",
    yourName: "Name",
    yourEmail: "Email",
    yourService: "Service",
    chooseService: "Choose a service",
    other: "Something else",
    yourMessage: "Description",
    messageHint: "What would you like to build, and for when?",
    send: "Send message",
    sending: "Sending…",
    orWhatsapp: "or message me on WhatsApp",
    sentTitle: "Message received",
    sentThanks: "Thank you",
    sentText: "I'll write back very soon to",
    again: "Send another message",
    formError: "The message could not be sent right now. You can write to me directly:",
    formRetry: "The message could not be sent right now. Please try again in a moment.",
    checkFields: "Add your name, a valid email and a few words about your idea.",
  },
  es: {
    work: "Proyectos",
    studio: "Estudio",
    contact: "Contacto",
    talk: "Hablemos",
    services: "Servicios",
    service: "Servicio",
    view: "Ver",
    drag: "Arrastra",
    includes: "Incluye",
    projects: "Proyectos",
    selectedWork: "Trabajos seleccionados",
    nextService: "Siguiente servicio",
    next: "Siguiente proyecto",
    allServices: "Todos los servicios",
    allWork: "Todos los proyectos",
    live: "Visitar sitio",
    year: "Año",
    scope: "Alcance",
    screen: "Pantalla",
    screens: "pantallas",
    explore: "Explorar",
    exploreProject: "Explorar el proyecto",
    liveSite: "Sitio en vivo",
    concept: "Estudio de diseño",
    challenge: "El reto",
    approach: "El enfoque",
    empty: "Hay nuevos proyectos tomando forma. Vuelve pronto.",
    scroll: "Desliza",
    about: "Sobre el estudio",
    hello: "Escríbenos",
    links: "En otros lugares",
    soon: "Los datos de contacto estarán disponibles pronto.",
    made: "Hecho con intención.",
    menu: "Menú",
    close: "Cerrar menú",
    home: "Inicio",
    previous: "Anterior",
    following: "Siguiente",
    play: "Reproducir vídeo",
    pause: "Pausar vídeo",
    local: "Hora local",
    direct: "Contacto directo",
    writeWhatsapp: "WhatsApp",
    sendEmail: "Email",
    formTitle: "Cuéntame tu idea",
    reachDirect: "O escríbeme directo",
    replyTime: "Respondo en menos de 24 horas",
    yourName: "Nombre",
    yourEmail: "Email",
    yourService: "Servicio",
    chooseService: "Elige un servicio",
    other: "Otra cosa",
    yourMessage: "Descripción",
    messageHint: "¿Qué te gustaría crear y para cuándo?",
    send: "Enviar mensaje",
    sending: "Enviando…",
    orWhatsapp: "o escríbeme por WhatsApp",
    sentTitle: "Mensaje recibido",
    sentThanks: "Gracias",
    sentText: "Te respondo muy pronto a",
    again: "Enviar otro mensaje",
    formError: "No se pudo enviar el mensaje ahora. Puedes escribirme directamente:",
    formRetry: "No se pudo enviar el mensaje ahora. Inténtalo de nuevo en un momento.",
    checkFields: "Añade tu nombre, un email válido y unas palabras sobre tu idea.",
  },
} as const;
