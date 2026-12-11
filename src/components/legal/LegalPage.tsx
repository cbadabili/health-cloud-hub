import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ChevronDown } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

/** Highlighted placeholder for a fact the business still has to confirm. */
export const Gap = ({ label }: { label: string }) => (
  <mark className="rounded-md bg-warning px-1.5 py-0.5 text-warning-foreground">
    [To confirm: {label}]
  </mark>
);

/** Renders a config value, or a Gap when it hasn't been filled in. */
export const Fact = ({ value, label }: { value: string | null; label: string }) =>
  value && value.trim() ? <>{value}</> : <Gap label={label} />;

export const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-28 border-b border-border/80 pb-9 last:border-0">
    <h2 className="text-xl font-extrabold tracking-[-0.025em] text-foreground sm:text-2xl">{title}</h2>
    <div className="mt-4 space-y-4 leading-7 text-muted-foreground [&_a]:font-semibold [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline [&_strong]:font-bold [&_strong]:text-foreground">
      {children}
    </div>
  </section>
);

export const List = ({ children }: { children: React.ReactNode }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-primary">{children}</ul>
);

export interface LegalSection {
  id: string;
  title: string;
}

interface LegalPageProps {
  title: string;
  lastUpdated: string;
  intro: React.ReactNode;
  gaps: number;
  sections: LegalSection[];
  callout?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared layout for legal pages: header, introduction, contents, article and footer. */
const LegalPage = ({ title, lastUpdated, intro, gaps, sections, callout, children }: LegalPageProps) => {
  const { hash } = useLocation();

  useEffect(() => {
    const el = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (el) el.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [hash]);

  useEffect(() => {
    document.title = `${title} | Clinithetics`;
    return () => {
      document.title = "Clinithetics | EMR & Medical Billing for Modern Practices";
    };
  }, [title]);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        <div className="border-b border-border/70 bg-gradient-hero">
          <div className="container py-12 sm:py-16">
            <Link to="/" className="group mb-8 inline-flex items-center gap-2 rounded-md text-sm font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              Back to home
            </Link>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">Clinithetics legal</p>
            <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.05em] text-foreground sm:text-6xl">{title}</h1>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Last updated: {lastUpdated}</p>
            <div className="mt-6 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{intro}</div>
          </div>
        </div>

        <div className="container py-10 sm:py-14">
          {gaps > 0 && (
            <div role="note" className="mb-8 flex gap-3 rounded-2xl border border-warning-foreground/20 bg-warning p-4 text-sm leading-6 text-warning-foreground">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                <strong>Draft.</strong> {gaps} detail{gaps === 1 ? " is" : "s are"} still being confirmed and
                {gaps === 1 ? " is" : " are"} marked below. This document is under legal review.
              </p>
            </div>
          )}
          {callout && <div className="mb-10">{callout}</div>}

          <details className="group mb-10 rounded-2xl border border-border bg-card p-5 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-extrabold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              On this page
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <ol className="mt-4 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="flex gap-2 rounded-lg px-2 py-2 text-muted-foreground hover:bg-secondary hover:text-primary">
                    <span className="text-xs tabular-nums text-primary">{String(index + 1).padStart(2, "0")}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </details>

          <div className="grid gap-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
            <nav aria-label="On this page" className="hidden lg:block">
              <div className="sticky top-28 rounded-2xl border border-border bg-card p-5 shadow-soft">
                <p className="mb-4 text-xs font-extrabold uppercase tracking-[0.16em] text-foreground">On this page</p>
                <ol className="space-y-1 text-sm">
                  {sections.map((section, index) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`} className="flex gap-2.5 rounded-lg px-2 py-2 leading-5 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary">
                        <span className="mt-0.5 text-[10px] font-bold tabular-nums text-primary/70">{String(index + 1).padStart(2, "0")}</span>
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>

            <article className="max-w-3xl space-y-9">{children}</article>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default LegalPage;
