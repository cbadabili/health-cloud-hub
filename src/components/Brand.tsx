import { HeartPulse } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface BrandProps {
  inverse?: boolean;
  onNavigate?: () => void;
}

const Brand = ({ inverse = false, onNavigate }: BrandProps) => (
  <Link
    to="/"
    aria-label="Clinithetics home"
    className="group inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    onClick={() => {
      onNavigate?.();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }}
  >
    <span
      className={cn(
        "grid h-10 w-10 place-items-center rounded-[14px] transition-transform duration-300 group-hover:-rotate-3",
        inverse ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground shadow-soft",
      )}
    >
      <HeartPulse className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
    </span>
    <span className="leading-none">
      <span className={cn("block text-[17px] font-extrabold tracking-[-0.035em]", inverse ? "text-ink-foreground" : "text-foreground")}>
        Clinithetics
      </span>
      <span className={cn("mt-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em]", inverse ? "text-ink-muted" : "text-muted-foreground")}>
        Care, coordinated
      </span>
    </span>
  </Link>
);

export default Brand;
