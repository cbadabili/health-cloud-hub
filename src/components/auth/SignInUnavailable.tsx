import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown in place of sign-in and the portals when the app has no connection settings. */
const SignInUnavailable = () => (
  <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-4">
    <section className="w-full max-w-lg rounded-lg border border-border bg-card p-6 sm:p-8 text-center">
      <Lock className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
      <h1 className="mt-4 text-2xl font-semibold">Sign-in is unavailable in this preview</h1>
      <p className="mt-3 text-muted-foreground">
        The patient, doctor and practice portals open once this preview is connected to the
        staging environment.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Back to home</Link>
      </Button>
    </section>
  </main>
);

export default SignInUnavailable;
