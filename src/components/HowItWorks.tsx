import { Button } from "@/components/ui/button";
import { ArrowRight, Check, Settings2, Stethoscope, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";

const steps = [
  {
    step: "01",
    icon: UserPlus,
    title: "Create your workspace",
    description: "Set up your account and practice profile with guided onboarding that keeps the essentials simple.",
    detail: "Account & practice profile",
  },
  {
    step: "02",
    icon: Settings2,
    title: "Make it yours",
    description: "Add your team, appointment types, availability and billing preferences around the way you work.",
    detail: "Team, schedule & billing",
  },
  {
    step: "03",
    icon: Stethoscope,
    title: "Care, coordinated",
    description: "Manage the day from one place, with each consultation, record, prescription and invoice connected.",
    detail: "Patients, care & payments",
  },
];

const HowItWorks = () => {
  return (
    <section id="how-it-works" className="bg-ink py-20 text-ink-foreground sm:py-24 lg:py-28">
      <div className="container">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-accent">From setup to first consult</p>
            <h2 className="max-w-md text-balance text-3xl font-extrabold leading-tight tracking-[-0.045em] sm:text-5xl">
              A better practice day starts in{" "}
              <span className="font-display font-normal italic tracking-normal text-accent">three simple steps.</span>
            </h2>
          </div>
          <p className="max-w-xl self-end text-base leading-7 text-ink-muted lg:justify-self-end">
            No complicated implementation maze. Clinithetics guides your practice from the first login to
            a connected daily workflow, with setup assistance when you need it.
          </p>
        </div>

        <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-6 lg:gap-10">
          {steps.map((step) => (
            <article key={step.step} className="border-t border-ink-line pt-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-5xl italic text-accent">{step.step}</span>
                <span className="grid h-11 w-11 place-items-center rounded-full border border-ink-line text-ink-foreground">
                  <step.icon className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
                </span>
              </div>
              <h3 className="mt-8 text-xl font-extrabold tracking-[-0.025em]">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-ink-muted">{step.description}</p>
              <p className="mt-6 flex items-center gap-2 text-xs font-bold text-ink-foreground">
                <Check className="h-4 w-4 text-accent" aria-hidden="true" />
                {step.detail}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-start gap-5 rounded-[26px] border border-ink-line bg-ink-foreground/5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <p className="font-extrabold">See what a calmer workday feels like.</p>
            <p className="mt-1.5 text-sm text-ink-muted">30 days free. No credit card. Setup assistance included.</p>
          </div>
          <Button variant="accent" size="lg" className="group shrink-0 rounded-full" asChild>
            <Link to="/auth?mode=signup&role=doctor">
              Start your free trial
              <ArrowRight className="transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
