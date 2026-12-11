import { Button } from "@/components/ui/button";
import { ArrowRight, Check, Clock3, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { DEFAULT_PRICING_COUNTRY, PLAN_PRICES, type PlanName } from "@/config/pricing";
import { COUNTRIES, formatMoney, type CountryCode } from "@/lib/locale";

type Feature = string | { text: string; comingSoon: true };
const soon = (text: string): Feature => ({ text, comingSoon: true });

const plans: {
  name: PlanName;
  description: string;
  features: Feature[];
  popular: boolean;
  cta: string;
}[] = [
  {
    name: "Basic",
    description: "The essentials for a small practice finding its rhythm.",
    features: [
      "Up to 500 patients",
      "Basic appointment scheduling",
      "Digital patient records",
      "Standard billing & invoicing",
      "Email support",
      soon("Basic reporting"),
    ],
    popular: false,
    cta: "Start free trial",
  },
  {
    name: "Pro",
    description: "More connected tools for a growing practice.",
    features: [
      "Up to 2,000 patients",
      soon("Advanced scheduling with automation"),
      "Complete EMR/EHR system",
      soon("Intelligent billing & PMB claims"),
      soon("Telehealth consultations"),
      "Digital prescriptions",
      soon("Advanced analytics"),
      "Priority support",
    ],
    popular: true,
    cta: "Start free trial",
  },
  {
    name: "Premium",
    description: "Flexible support for larger and multi-site practices.",
    features: [
      "Unlimited patients",
      "Multiple sites with per-site staff access",
      soon("Advanced telehealth features"),
      soon("Custom integrations"),
      soon("White-label options"),
      "Dedicated account manager",
      "24/7 phone support",
      soon("Custom reporting"),
      soon("API access"),
    ],
    popular: false,
    cta: "Get started",
  },
];

const Pricing = () => {
  const [country, setCountry] = useState<CountryCode>(DEFAULT_PRICING_COUNTRY);
  const currency = COUNTRIES[country].currency;
  const priceFor = (plan: PlanName) => {
    const amount = PLAN_PRICES[plan][currency];
    return amount === null ? null : formatMoney(amount, currency, { whole: true });
  };

  return (
    <section id="pricing" className="border-t border-border/70 bg-secondary/35 py-20 sm:py-24 lg:py-28">
      <div className="container">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-primary">Straightforward by design</p>
          <h2 className="text-balance text-3xl font-extrabold leading-tight tracking-[-0.045em] text-foreground sm:text-5xl">
            Pricing that grows with{" "}
            <span className="font-display font-normal italic tracking-normal text-primary">your practice.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
            Choose the plan that fits today. Every plan starts with a 30-day free trial and includes our core EMR tools.
          </p>
          <div role="group" aria-label="Show prices for" className="mt-8 inline-flex max-w-full rounded-full border border-border bg-card p-1.5 shadow-soft">
            {(Object.keys(COUNTRIES) as CountryCode[]).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={country === code}
                onClick={() => setCountry(code)}
                className={`rounded-full px-3 py-2.5 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5 sm:text-sm ${
                  country === code ? "bg-primary text-primary-foreground shadow-soft" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {COUNTRIES[code].name} <span className="hidden sm:inline">({COUNTRIES[code].currency})</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto mt-12 grid max-w-6xl items-stretch gap-5 lg:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={plan.popular
                ? "relative flex flex-col rounded-[28px] border-2 border-primary bg-card p-7 shadow-card sm:p-8"
                : "relative flex flex-col rounded-[28px] border border-border bg-card p-7 shadow-soft transition-shadow hover:shadow-card sm:p-8"}
            >
              {plan.popular && (
                <div className="absolute right-6 top-6 inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-accent-foreground">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Most popular
                </div>
              )}

              <div className={plan.popular ? "pr-24" : ""}>
                <h3 className="text-2xl font-extrabold tracking-[-0.035em] text-foreground">{plan.name}</h3>
                <p className="mt-3 min-h-12 max-w-xs text-sm leading-6 text-muted-foreground">{plan.description}</p>
              </div>
              <div className="mt-7 border-y border-border/80 py-7">
                {priceFor(plan.name) ? (
                  <div className="flex flex-wrap items-end gap-x-2 gap-y-1">
                    <span className="text-4xl font-extrabold tracking-[-0.05em] text-foreground">{priceFor(plan.name)}</span>
                    <span className="pb-1 text-sm font-medium text-muted-foreground">/ month</span>
                  </div>
                ) : (
                  <span className="text-3xl font-extrabold tracking-[-0.04em] text-foreground">Contact us</span>
                )}
                <p className="mt-2 text-xs text-muted-foreground">Per practice, per month</p>
              </div>

              <ul className="my-7 flex-1 space-y-3.5">
                {plan.features.map((feature) => {
                  const text = typeof feature === "string" ? feature : feature.text;
                  const comingSoon = typeof feature !== "string";
                  return (
                    <li key={text} className="flex items-start gap-3">
                      {comingSoon ? (
                        <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      ) : (
                        <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                          <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      )}
                      <span className={comingSoon ? "text-sm leading-5 text-muted-foreground" : "text-sm leading-5 text-foreground"}>
                        {text}
                        {comingSoon && <span className="ml-1.5 inline-block rounded-full bg-muted px-2 py-0.5 align-middle text-[10px] font-bold text-muted-foreground">Coming soon</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <Button variant={plan.popular ? "hero" : "medical-outline"} size="lg" className="group w-full rounded-full" asChild>
                <Link to="/auth?mode=signup&role=doctor">
                  {plan.cta}
                  <ArrowRight className="transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </article>
          ))}
        </div>

        <div className="mx-auto mt-10 max-w-3xl text-center">
          <p className="text-sm font-semibold text-foreground">30-day free trial <span className="mx-2 text-border">•</span> No setup fees <span className="mx-2 text-border">•</span> Cancel anytime</p>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Features marked “Coming soon” are in development and not available yet.</p>
          <p className="mt-5 text-sm text-muted-foreground">
            Need something tailored?{" "}
            <a href="mailto:sales@clinithetics.com" className="font-bold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">
              Talk to our sales team
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default Pricing;
