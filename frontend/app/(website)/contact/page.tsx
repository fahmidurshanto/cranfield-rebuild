import type { Metadata } from "next";
import { Container, PageHero } from "@/components/website/blocks";
import { ContactForm } from "@/components/website/contact-form";
import { CONTACT, SITE } from "@/lib/website-content";

export const metadata: Metadata = {
  title: "Contact Us",
  description: CONTACT.heading,
};

const CARDS = [
  { heading: "Address", body: SITE.address },
  { heading: "Mail Us", body: SITE.email, href: `mailto:${SITE.email}` },
  {
    heading: "Phone number",
    body: SITE.phone,
    href: `tel:${SITE.phone.replace(/[^+\d]/g, "")}`,
  },
];

export default function ContactPage() {
  return (
    <>
      <PageHero
        kicker={CONTACT.title}
        title={CONTACT.heading}
        lead={SITE.incorporated}
        image="/website/cityline.jpg"
        imageAlt="City skyline at a shared ownership resort destination"
        crumbs={[{ label: "Home", href: "/" }, { label: "Contact" }]}
      />
      <section className="bg-canvas">
        <Container className="grid items-start gap-8 py-16 lg:grid-cols-[380px_1fr] lg:py-20">
          <div className="space-y-5">
            {CARDS.map((card) => (
              <div
                key={card.heading}
                className="rounded-3xl border border-navy-100 bg-white p-6 shadow-card"
              >
                <h2 className="text-xs font-bold tracking-[0.2em] text-gold-700 uppercase">
                  {card.heading}
                </h2>
                <p className="mt-2.5 text-base leading-relaxed font-semibold break-all text-navy-950">
                  {card.href ? (
                    <a
                      href={card.href}
                      className="underline decoration-gold-500/60 underline-offset-4 hover:text-gold-700"
                    >
                      {card.body}
                    </a>
                  ) : (
                    card.body
                  )}
                </p>
              </div>
            ))}
            <div className="rounded-3xl bg-navy-900 p-6 text-navy-100 shadow-card">
              <h2 className="font-display text-xl font-bold text-white">
                Existing customer?
              </h2>
              <p className="mt-2 leading-relaxed">
                Sign in to the customer portal to view your profile and
                documents.
              </p>
              <a
                href="/login"
                className="mt-5 inline-block rounded-full bg-gold-500 px-6 py-3 font-bold text-navy-950 transition-colors hover:bg-gold-400"
              >
                Customer Login
              </a>
            </div>
          </div>
          <ContactForm />
        </Container>
      </section>
    </>
  );
}
