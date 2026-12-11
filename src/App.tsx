import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "next-themes";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { PracticeProvider } from "@/hooks/usePractice";
import Onboarding from "./pages/practice/Onboarding";
import AcceptInvite from "./pages/practice/AcceptInvite";
import { supabaseConfigured } from "@/integrations/supabase/client";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
    {!supabaseConfigured ? (
      <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-4">
        <section className="w-full max-w-lg rounded-lg border border-border bg-card p-6 sm:p-8">
          <h1 className="text-2xl font-semibold">This app isn&apos;t configured yet</h1>
          <p className="mt-3 text-muted-foreground">
            The Supabase connection is missing. Ask the site administrator to configure
            VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then reload this page.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Use the public anonymous key. Never put a service-role key in a VITE_ variable.
          </p>
        </section>
      </main>
    ) : (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PracticeProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/privacy" element={<PrivacyPolicy />} />
                  <Route path="/terms" element={<TermsOfService />} />
                  <Route
                    path="/dashboard"
                    element={(
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    )}
                  />
                  <Route
                    path="/onboarding"
                    element={(
                      <ProtectedRoute>
                        <Onboarding />
                      </ProtectedRoute>
                    )}
                  />
                  {/* Open to signed-out visitors: it shows who invited them and links to sign in. */}
                  <Route path="/invite/:token" element={<AcceptInvite />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
            </TooltipProvider>
          </PracticeProvider>
        </AuthProvider>
      </QueryClientProvider>
    )}
  </ThemeProvider>
);

export default App;
