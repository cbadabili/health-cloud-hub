import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="grid flex-1 place-items-center bg-gradient-hero px-4 py-20 text-center">
        <div>
          <p className="font-display text-8xl italic text-primary sm:text-9xl">404</p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-foreground sm:text-4xl">This page isn’t in the diary.</h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-7 text-muted-foreground">
            The link may be old or the page may have moved. Let’s get you back to somewhere useful.
          </p>
          <Button variant="hero" size="lg" className="group mt-8 rounded-full" asChild>
            <Link to="/">
              <ArrowLeft className="transition-transform group-hover:-translate-x-1" />
              Return to home
            </Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
