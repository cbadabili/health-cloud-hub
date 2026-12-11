import { Button } from "@/components/ui/button";
import { ArrowUpRight, LayoutDashboard, LogOut, Menu, User, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import Brand from "@/components/Brand";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const navigation = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Who it's for", href: "/#who-its-for" },
  { label: "Pricing", href: "/#pricing" },
];

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, signOut } = useAuth();
  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="container flex h-[76px] items-center justify-between gap-6">
        <Brand onNavigate={closeMenu} />

        <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
          {navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="max-w-56 gap-2 rounded-full">
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl p-2">
                <DropdownMenuItem asChild className="rounded-lg">
                  <Link to="/dashboard">
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    Open my portal
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut} className="rounded-lg">
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" className="rounded-full px-4" asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
              <Button variant="hero" className="group rounded-full px-5" asChild>
                <Link to="/auth?mode=signup">
                  Get started
                  <ArrowUpRight className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </Button>
            </>
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="rounded-full lg:hidden"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-navigation"
        >
          {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {isMenuOpen && (
        <div id="mobile-navigation" className="border-t border-border bg-background lg:hidden">
          <nav aria-label="Mobile navigation" className="container flex flex-col py-5">
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={closeMenu}
                className="flex min-h-12 items-center justify-between border-b border-border/70 py-3 text-base font-semibold text-foreground"
              >
                {item.label}
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </a>
            ))}
            <div className="mt-5 grid gap-3">
              <ThemeToggle showLabel className="rounded-xl" />
              {user ? (
                <>
                  <p className="truncate px-1 text-sm text-muted-foreground">{user.email}</p>
                  <Button variant="hero" className="w-full rounded-xl" asChild>
                    <Link to="/dashboard" onClick={closeMenu}>
                      <LayoutDashboard className="h-4 w-4" />
                      Open my portal
                    </Link>
                  </Button>
                  <Button variant="ghost" onClick={signOut} className="justify-start rounded-xl">
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign out
                  </Button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="outline" className="rounded-full" asChild>
                    <Link to="/auth" onClick={closeMenu}>Sign in</Link>
                  </Button>
                  <Button variant="hero" className="rounded-full" asChild>
                    <Link to="/auth?mode=signup" onClick={closeMenu}>Get started</Link>
                  </Button>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
