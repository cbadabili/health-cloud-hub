import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ClipboardList, Stethoscope, UserRound } from "lucide-react";

const audiences = [
  {
    icon: Stethoscope,
    eyebrow: "For clinical teams",
    title: "Doctors",
    summary: "Spend less time chasing admin and more time with the person in front of you.",
    points: [
      "A clear daily schedule",
      "Patient records and consultation notes",
      "Digital prescriptions",
      "Coordinated virtual consultations",
    ],
    cta: "Explore the doctor portal",
    route: "/auth?mode=signup&role=doctor",
  },
  {
    icon: UserRound,
    eyebrow: "For people receiving care",
    title: "Patients",
    summary: "One simple place to manage appointments and stay connected to your care.",
    points: [
      "Book and manage appointments",
      "View visit records and prescriptions",
      "Track invoices and payments",
      "Prepare for telehealth sessions",
    ],
    cta: "Explore the patient portal",
    route: "/auth?mode=signup&role=patient",
  },
  {
    icon: ClipboardList,
    eyebrow: "For operational teams",
    title: "Practice managers",
    summary: "Keep the people, payments and moving parts of your practice in view.",
    points: [
      "Manage staff and patient accounts",
      "Track payments and doctor payouts",
      "Monitor PMB claim documentation",
      "Control role-based access",
    ],
    cta: "Set up your practice",
    route: "/auth?mode=signup&role=doctor",
  },
];

const WhoItsFor = () => {
  return (
    <section id="who-its-for" className="bg-background py-20 sm:py-24 lg:py-28">
      <div className="container">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-primary">Designed around real roles</p>
          <h2 className="text-balance text-3xl font-extrabold leading-tight tracking-[-0.045em] text-foreground sm:text-5xl">
            One practice. Three clearer{" "}
            <span className="font-display font-normal italic tracking-normal text-primary">points of view.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
            Everyone sees the tools and information relevant to them—without the clutter of someone else’s job.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {audiences.map((audience, index) => (
            <article
              key={audience.title}
              className={index === 1 ? "flex flex-col rounded-[28px] border border-primary/20 bg-secondary/65 p-7 sm:p-8" : "flex flex-col rounded-[28px] border border-border bg-card p-7 shadow-soft sm:p-8"}
            >
              <div className="flex items-center justify-between">
                <span className={index === 1 ? "rounded-2xl bg-primary p-3 text-primary-foreground" : "rounded-2xl bg-secondary p-3 text-primary"}>
                  <audience.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted-foreground">{audience.eyebrow}</span>
              </div>
              <h3 className="mt-7 text-2xl font-extrabold tracking-[-0.035em] text-foreground">{audience.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{audience.summary}</p>
              <ul className="mt-6 flex-1 space-y-3.5 border-t border-border/80 pt-6">
                {audience.points.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm font-medium text-foreground">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                      <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <Link
                to={audience.route}
                className="group mt-8 inline-flex items-center gap-2 self-start rounded-md text-sm font-extrabold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {audience.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>

        <div className="relative mt-16 overflow-hidden rounded-[30px] bg-gradient-hero px-6 py-10 text-center shadow-soft sm:px-10 sm:py-12">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">Your next practice day</p>
          <h2 className="mx-auto mt-3 max-w-2xl text-balance text-3xl font-extrabold tracking-[-0.04em] text-foreground sm:text-4xl">
            Ready to make practice feel lighter?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            Start with a 30-day free trial and discover a more connected way to care.
          </p>
          <Button variant="hero" size="lg" className="group mt-7 rounded-full" asChild>
            <Link to="/auth?mode=signup&role=doctor">
              Try it with your practice
              <ArrowRight className="transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default WhoItsFor;
