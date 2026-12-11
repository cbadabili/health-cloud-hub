import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "@/components/Brand";

const productLinks = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Who it’s for", href: "/#who-its-for" },
  { label: "Pricing", href: "/#pricing" },
];

const Footer = () => {
  return (
    <footer className="bg-ink pb-8 pt-16 text-ink-foreground sm:pt-20">
      <div className="container">
        <div className="grid gap-12 border-b border-ink-line pb-12 md:grid-cols-2 lg:grid-cols-[1.4fr_0.7fr_0.7fr_1fr]">
          <div>
            <Brand inverse />
            <p className="mt-6 max-w-sm text-sm leading-6 text-ink-muted">
              A connected cloud workspace for appointments, patient records, medical billing and coordinated care.
            </p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-ink-line px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Built for Southern African care
            </p>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-foreground">Explore</h2>
            <ul className="mt-5 space-y-3.5">
              {productLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="text-sm text-ink-muted transition-colors hover:text-accent">{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-foreground">Company</h2>
            <ul className="mt-5 space-y-3.5">
              <li><Link to="/privacy" className="text-sm text-ink-muted transition-colors hover:text-accent">Privacy policy</Link></li>
              <li><Link to="/terms" className="text-sm text-ink-muted transition-colors hover:text-accent">Terms of service</Link></li>
              <li><Link to="/privacy#your-rights" className="text-sm text-ink-muted transition-colors hover:text-accent">Your data rights</Link></li>
              <li><Link to="/privacy#cookies" className="text-sm text-ink-muted transition-colors hover:text-accent">Cookie policy</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-foreground">Get in touch</h2>
            <div className="mt-5 space-y-4">
              <a href="mailto:support@clinithetics.com" className="group flex items-start gap-3 text-sm text-ink-muted transition-colors hover:text-accent">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>support@clinithetics.com</span>
              </a>
              <div className="flex items-start gap-3 text-sm text-ink-muted">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Cape Town, South Africa</span>
              </div>
              <Link to="/auth" className="group inline-flex items-center gap-2 pt-2 text-sm font-bold text-ink-foreground transition-colors hover:text-accent">
                Sign in to your portal
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-7 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Clinithetics. All rights reserved.</p>
          <p>Thoughtful technology for better practice days.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
