/*
 * The shapes of the site's content and of a contact message, checked with zod.
 * Only the server and the admin use these: public pages import the types from
 * ./content, which keeps zod out of every visitor's download.
 */
import { z } from "zod";
export const bi = z.object({
  en: z.string().max(8000),
  es: z.string().max(8000),
});
export type Bilingual = z.infer<typeof bi>;
export const safeUrl = z.string().refine(
  (v) =>
    !v ||
    (/^https:\/\//.test(v) &&
      (() => {
        try {
          const u = new URL(v);
          return !u.username && !u.password;
        } catch {
          return false;
        }
      })()),
  "Use a valid HTTPS URL",
);
export const mediaUrl = z.string().refine(
  (v) =>
    !v ||
    (/^\/images\/[a-zA-Z0-9._/-]+$/.test(v) && !v.includes("..")) ||
    (() => {
      try {
        const u = new URL(v);
        return (
          u.protocol === "https:" &&
          !u.username &&
          !u.password &&
          (u.hostname.endsWith(".supabase.co") ||
            (u.hostname === "res.cloudinary.com" &&
              /^\/[\w-]+\/(image|video)\/upload\//.test(u.pathname)))
        );
      } catch {
        return false;
      }
    })(),
  "Use an uploaded image or video",
);
export const settingsSchema = z.object({
  brand: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  email: z.union([z.literal(""), z.email()]),
  whatsapp: z.string().regex(/^\+?[0-9 ]{0,20}$/),
  logo: mediaUrl,
  portrait: mediaUrl,
  heroMobileImage: mediaUrl,
  heroImage: mediaUrl,
  detailImage: mediaUrl,
  studioImage: mediaUrl,
  // Added after launch: saved settings without it read as empty.
  contactImage: mediaUrl.default(""),
  interludeTitle: bi,
  interludeRibbon: bi,
  availability: bi,
  heroEyebrow: bi,
  heroTitle: bi,
  heroDescription: bi,
  introEyebrow: bi,
  introTitle: bi,
  introText: bi,
  workTitle: bi,
  studioTitle: bi,
  studioText: bi,
  contactTitle: bi,
  contactText: bi,
  seoTitle: bi,
  seoDescription: bi,
  socials: z
    .array(z.object({ label: z.string().min(1).max(40), url: safeUrl }))
    .max(12),
});
export const categorySchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(60),
  title: bi,
  description: bi,
  image: mediaUrl,
  kind: z.enum(["website", "dashboard", "mobile"]),
  services: bi,
  sort_order: z.number().int().min(0),
});
export const workSchema = z.object({
  id: z.uuid(),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(120),
  title: z.string().min(1).max(150),
  category_id: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  cover: mediaUrl,
  video: mediaUrl,
  url: safeUrl,
  description: bi,
  challenge: bi,
  approach: bi,
  services: z.array(z.string().max(100)).max(12),
  gallery: z.array(mediaUrl).max(20),
  featured: z.boolean(),
  published: z.boolean(),
  concept: z.boolean(),
  kind: z.enum(["website", "dashboard", "mobile"]),
  sort_order: z.number().int().min(0),
});
/** A message from the contact form. `website` is a trap field that people never see. */
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(160),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+0-9 ()-]*$/),
  service: z.string().trim().max(80),
  message: z.string().trim().min(10).max(3000),
  locale: z.enum(["en", "es"]),
  website: z.string().max(200),
  startedAt: z.number(),
});
export type ContactMessage = z.infer<typeof contactSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Work = z.infer<typeof workSchema>;
