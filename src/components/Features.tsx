import {
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Clock3,
  CreditCard,
  FileText,
  Pill,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { Link } from "react-router-dom";

const features = [
  {
    icon: CalendarDays,
    title: "Smart scheduling",
    description: "Keep appointments, availability and daily schedules clear for your whole practice.",
    route: "/dashboard",
  },
  {
    icon: FileText,
    title: "Complete EMR/EHR",
    description: "Bring consultation notes, medical history and treatment plans into one living patient record.",
    route: "/dashboard",
  },
  {
    icon: CreditCard,
    title: "Intelligent billing",
    description: "Create invoices, follow payments and prepare the documents needed for external PMB claims.",
    route: "/dashboard",
  },
  {
    icon: Video,
    title: "Telehealth",
    description: "Coordinate virtual consultations alongside the patient record, notes and follow-up care.",
    route: "/dashboard",
  },
  {
    icon: Pill,
    title: "Digital prescriptions",
    description: "Create prescriptions from the consultation and share them securely with your patient.",
    route: "/dashboard",
  },
  {
    icon: BarChart3,
    title: "Practice insight",
    description: "Understand appointment activity, revenue and performance with clear operational reports.",
    route: "/dashboard",
  },
  {
    icon: ShieldCheck,
    title: "Privacy by design",
    description: "Role-based access and encrypted connections support your POPIA and DPA responsibilities.",
    route: "/privacy#security",
  },
  {
    icon: Users,
    title: "A place for every role",
    description: "Focused experiences for doctors, patients, practice managers and administrators.",
    route: "/#who-its-for",
  },
  {
    icon: Clock3,
    title: "Support when you need it",
    description: "Get help from a team that understands the daily realities of running a practice.",
    route: "mailto:support@clinithetics.com",
  },
];

const Features = () => {
  return (
    <section id="features" className="bg-background py-20 sm:py-24 lg:py-28">
      <div className="container">
        <div className="mb-12 grid gap-6 lg:grid-cols-[1fr_0.7fr] lg:items-end">
          <div>
            <p className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-primary">One connected workspace</p>
            <h2 className="max-w-2xl text-balance text-3xl font-extrabold leading-tight tracking-[-0.045em] text-foreground sm:text-5xl">
              Everything your practice needs.{" "}
              <span className="font-display font-normal italic tracking-normal text-primary">Beautifully organised.</span>
            </h2>
          </div>
          <p className="max-w-lg text-base leading-7 text-muted-foreground lg:justify-self-end">
            Less switching between tools. Fewer loose ends. Every feature is designed to make the next
            step in care feel obvious.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => {
            const content = (
              <div className="group relative flex h-full min-h-64 flex-col overflow-hidden rounded-[26px] border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-card sm:p-7">
                <div className="flex items-start justify-between">
                  <div className={index % 3 === 1 ? "rounded-2xl bg-accent p-3 text-accent-foreground" : "rounded-2xl bg-secondary p-3 text-primary"}>
                    <feature.icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <span className="text-xs font-bold tabular-nums text-muted-foreground/70">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-7 text-xl font-extrabold tracking-[-0.03em] text-foreground">{feature.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                <div className="mt-6 flex items-center justify-between text-xs font-bold text-primary">
                  <span>{feature.route.startsWith("mailto:") ? "Contact support" : "Explore feature"}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden="true" />
                </div>
              </div>
            );

            return feature.route.startsWith("mailto:") ? (
              <a key={feature.title} href={feature.route} className="block h-full rounded-[26px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                {content}
              </a>
            ) : (
              <Link key={feature.title} to={feature.route} className="block h-full rounded-[26px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                {content}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Features;
