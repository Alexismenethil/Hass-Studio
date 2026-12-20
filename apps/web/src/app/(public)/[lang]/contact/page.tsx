import { pageMetadata } from "@/lib/server/metadata";
import { getContent } from "@/lib/server/content";
import { text, copy, whatsappLink, type Locale } from "@/lib/content";
import { Arrow, SocialIcon } from "@/components/icon";
import { Chars } from "@/components/text";
import { auraSource } from "@/lib/media";
import { ContactDesk } from "@/components/contact-desk";

/**
 * Contact, in one column: the title, Burbu with a button that opens the form,
 * and under it every other way to reach the studio, written out.
 */
export default async function Contact({ params }: { params: Promise<{ lang: Locale }> }) {
  const { lang } = await params;
  const { settings: s, categories } = await getContent();
  const t = copy[lang];
  const direct = [
    s.email && { label: t.sendEmail, value: s.email, href: "mailto:" + s.email },
    s.whatsapp && { label: t.writeWhatsapp, value: s.whatsapp, href: whatsappLink(s.whatsapp) },
  ].filter((x) => !!x);
  const socials = s.socials.filter((social) => social.url);
  return (
    <main id="main" className="contact-main">
      <section className="contact" data-header="light">
        <div className="contact-bg" aria-hidden="true">
          <img className="media" src={auraSource(s.contactImage || s.studioImage || s.heroImage)} alt="" />
        </div>
        <div className="contact-flow">
          <ContactDesk
            locale={lang}
            services={categories.map((c) => text(c.title, lang)).filter(Boolean)}
            email={s.email}
            whatsapp={s.whatsapp}
          >
            <h1 className="display" data-chars>
              <Chars text={text(s.contactTitle, lang)} italicLast />
            </h1>
            <p className="contact-lead" data-reveal>
              {text(s.contactText, lang)}
            </p>
          </ContactDesk>

          {(direct.length > 0 || socials.length > 0) && (
            <div className="ways" data-reveal>
              <p className="ways-title">{t.reachDirect}</p>
              {direct.length > 0 && (
                <div className="ways-card">
                  {direct.map((item) => (
                    <a
                      key={item.href}
                      className="way"
                      href={item.href}
                      target={item.href.startsWith("http") ? "_blank" : undefined}
                      rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}
                    >
                      <i className="way-icon">
                        <SocialIcon url={item.href} />
                      </i>
                      <span className="way-text">
                        <small>{item.label}</small>
                        <b>{item.value}</b>
                      </span>
                      <Arrow diagonal />
                    </a>
                  ))}
                </div>
              )}
              {socials.length > 0 && (
                <div className="ways-socials">
                  {socials.map((social) => (
                    <a
                      key={social.url}
                      className="way-social"
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <SocialIcon url={social.url} />
                      <span>{social.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ lang: Locale }> }) {
  const { lang } = await params;
  return pageMetadata(lang, "/contact");
}
