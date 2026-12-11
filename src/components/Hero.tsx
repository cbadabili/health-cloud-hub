import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  Video,
} from "lucide-react";
import { Link } from "react-router-dom";

const schedule = [
  { time: "08:30", title: "Consultation", type: "In person", icon: CalendarDays },
  { time: "10:00", title: "Follow-up", type: "In person", icon: FileText },
  { time: "11:30", title: "Telehealth", type: "Video visit", icon: Video },
];

const ProductPreview = () => (
  <div className="relative mx-auto w-full max-w-[590px] lg:ml-auto">
    <div className="absolute -left-5 -top-5 h-24 w-24 rounded-[30px] border border-primary/15" aria-hidden="true" />
    <div
      className="relative overflow-hidden rounded-[28px] border border-primary/15 bg-card shadow-elevated"
      role="img"
      aria-label="Illustrative preview of a Clinithetics practice schedule"
    >
      <div className="flex items-center justify-between border-b border-border bg-background/70 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-primary/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-primary/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-accent" />
        </div>
        <span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-secondary-foreground">
          Product preview
        </span>
      </div>

      <div className="grid gap-5 p-5 sm:grid-cols-[1fr_150px] sm:p-7">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Practice overview</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <h2 className="text-xl font-extrabold tracking-[-0.04em] text-foreground">Today’s schedule</h2>
            <span className="text-xs font-semibold text-primary">3 appointments</span>
          </div>

          <div className="mt-5 space-y-2.5">
            {schedule.map((item, index) => (
              <div
                key={item.time}
                className="flex items-center gap-3 rounded-2xl border border-border/80 bg-background/65 p-3"
              >
                <div className={index === 2 ? "rounded-xl bg-accent p-2.5 text-accent-foreground" : "rounded-xl bg-secondary p-2.5 text-primary"}>
                  <item.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{item.type}</p>
                </div>
                <span className="text-xs font-bold tabular-nums text-foreground">{item.time}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
          <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
            <Clock3 className="h-5 w-5 opacity-75" />
            <p className="mt-5 text-[11px] opacity-75">Next appointment</p>
            <p className="mt-1 text-xl font-extrabold tracking-tight">08:30</p>
          </div>
          <div className="rounded-2xl border border-border bg-background/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-muted-foreground">This week</p>
              <LayoutGrid className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-5 flex h-12 items-end gap-1.5" aria-hidden="true">
              {[38, 65, 48, 82, 58, 92].map((height, index) => (
                <span
                  key={index}
                  className={index === 5 ? "flex-1 rounded-t-md bg-accent" : "flex-1 rounded-t-md bg-primary/20"}
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div className="absolute -bottom-5 left-5 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground shadow-card sm:-left-6">
      <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-accent-foreground">
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      Records, billing and care in sync
    </div>
  </div>
);

const trustItems = [
  {
    icon: MapPin,
    title: "Local by design",
    text: "Built for Botswana and South Africa, with local currencies, IDs and time zones.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy at the core",
    text: "Role-based access, two-step staff sign-in and an audit trail for sensitive actions.",
  },
  {
    icon: LayoutGrid,
    title: "One connected workspace",
    text: "Scheduling, records, prescriptions, billing and telehealth without the patchwork.",
  },
];

const Hero = () => {
  return (
    <section className="relative overflow-hidden border-b border-border/70 bg-gradient-hero">
      <div className="container py-14 sm:py-20 lg:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
          <div className="animate-enter max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-primary/15 bg-background/60 px-3.5 py-2 text-xs font-bold text-primary shadow-soft backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-medical-green" aria-hidden="true" />
              EMR & medical billing, thoughtfully connected
            </div>

            <h1 className="text-balance text-[2.75rem] font-extrabold leading-[1.03] tracking-[-0.055em] text-foreground sm:text-6xl lg:text-[4.35rem]">
              More time for care.{" "}
              <span className="font-display font-normal italic tracking-[-0.025em] text-primary">Less time on admin.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Clinithetics brings appointments, patient records, billing and telehealth into one calm,
              secure workspace—so your practice can move as one.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button variant="hero" size="xl" className="group rounded-full" asChild>
                <Link to="/auth?mode=signup&role=doctor">
                  I’m a doctor
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button variant="medical-outline" size="xl" className="group rounded-full" asChild>
                <Link to="/auth?mode=signup&role=patient">
                  I’m a patient
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-xs font-medium text-muted-foreground">
              30-day free trial <span className="mx-2 text-border">•</span> No credit card required
            </p>
          </div>

          <div className="animate-enter-delayed pb-5 pl-2 pr-1 sm:px-5 lg:px-0">
            <ProductPreview />
          </div>
        </div>

        <div className="mt-16 grid border-t border-primary/15 pt-8 sm:grid-cols-3 sm:gap-8 lg:mt-20">
          {trustItems.map((item) => (
            <div key={item.title} className="flex gap-4 border-b border-primary/10 py-6 last:border-0 sm:block sm:border-b-0 sm:py-0">
              <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-extrabold text-foreground">{item.title}</h2>
                <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Hero;
