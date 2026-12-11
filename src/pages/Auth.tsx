import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Stethoscope, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/integrations/db';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ThemeToggle from '@/components/ThemeToggle';
import { COUNCILS, isValidRegistrationNumber, type RegistrationCouncil } from '@/lib/doctorVerification';

const Auth = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Links can deep-link into a tab and role, e.g. /auth?mode=signup&role=doctor
  const initialRole: 'patient' | 'doctor' = searchParams.get('role') === 'doctor' ? 'doctor' : 'patient';
  const [activeTab, setActiveTab] = useState(searchParams.get('mode') === 'signup' ? 'signup' : 'signin');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Where to go after signing in. Only same-site paths are allowed, never another website.
  const rawNext = searchParams.get('next') ?? '';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.includes('\\') ? rawNext : '/dashboard';
  const [formData, setFormData] = useState({
    email: searchParams.get('email') ?? '',
    password: '',
    firstName: '',
    lastName: '',
    role: initialRole,
    registrationCouncil: '' as RegistrationCouncil | '',
    registrationNumber: ''
  });

  // Keep the form in sync if the query string changes while on this page
  useEffect(() => {
    setActiveTab(searchParams.get('mode') === 'signup' ? 'signup' : 'signin');
    const role = searchParams.get('role');
    if (role === 'doctor' || role === 'patient') {
      setFormData((prev) => ({ ...prev, role }));
    }
  }, [searchParams]);

  // Redirect if already authenticated
  useEffect(() => {
    if (user) {
      navigate(nextPath, { replace: true });
    }
  }, [user, navigate, nextPath]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          toast.error('Invalid email or password. Please check your credentials.');
        } else if (error.message.includes('Email not confirmed')) {
          toast.error('Please check your email and click the confirmation link before signing in.');
        } else if (error.message.includes('email_address_not_authorized')) {
          toast.error('Please confirm your email address before signing in.');
        } else {
          toast.error(error.message);
        }
      } else {
        toast.success('Welcome back!');
        // Small delay to ensure the session is set before navigation
        setTimeout(() => {
          window.location.href = nextPath;
        }, 100);
      }
    } catch (error) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const strongPasswordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{12,}$/;
      if (!strongPasswordPattern.test(formData.password)) {
        toast.error('Use a stronger password: 12+ chars, uppercase, lowercase, number, and symbol.');
        return;
      }

      const isDoctor = formData.role === 'doctor';
      if (isDoctor && !formData.registrationCouncil) {
        toast.error('Please choose the council you are registered with.');
        return;
      }
      if (isDoctor && !isValidRegistrationNumber(formData.registrationNumber)) {
        toast.error('Please enter your registration number (3 to 40 characters).');
        return;
      }

      const postSignUpPath = !isDoctor && nextPath === '/dashboard' ? '/patient/onboarding' : nextPath;
      const redirectUrl = `${window.location.origin}${postSignUpPath}`;
      
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            first_name: formData.firstName,
            last_name: formData.lastName,
            role: formData.role,
            ...(isDoctor && {
              registration_council: formData.registrationCouncil,
              registration_number: formData.registrationNumber.trim()
            })
          }
        }
      });

      if (error) {
        if (error.message.includes('User already registered')) {
          toast.error('An account with this email already exists. Please sign in instead.');
        } else if (error.message.includes('Password should be')) {
          toast.error('Password does not meet security requirements.');
        } else if (error.message.includes('email address is not allowed')) {
          toast.error('Enter a real email address that can receive your verification email.');
        } else {
          toast.error('Could not create account. Please verify your details and try again.');
        }
      } else if (data.user) {
        if (isDoctor) {
          toast.success('Account created. We will verify your registration before you can access patient data.');
        }
        if (data.session) {
          toast.success(isDoctor ? 'Redirecting to your doctor portal...' : 'Account created! Let’s choose your practice.');
          setTimeout(() => {
            window.location.href = postSignUpPath;
          }, 500);
        } else {
          toast.success('Account created successfully! Please check your email for verification.');
        }
      }
    } catch (error) {
      toast.error('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-hero flex items-center justify-center p-4">
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6 group">
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
            <span className="text-medical-blue">Back to Home</span>
          </Link>
          
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="p-2 bg-gradient-primary rounded-lg">
              <Stethoscope className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-medical-dark">Clinithetics</h1>
              <p className="text-xs text-medical-gray">EMR & Billing</p>
            </div>
          </div>
        </div>

        <Card className="border border-border shadow-card">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-medical-dark">
              Welcome to Clinithetics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign In</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>
              
              <TabsContent value="signin">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="Enter your email"
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={handleInputChange}
                        placeholder="Enter your password"
                        required
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                  
                  <Button 
                    type="submit" 
                    className="w-full" 
                    variant="hero"
                    disabled={loading}
                  >
                    {loading ? 'Signing In...' : 'Sign In'}
                  </Button>
                </form>
              </TabsContent>
              
              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input
                        id="firstName"
                        name="firstName"
                        value={formData.firstName}
                        onChange={handleInputChange}
                        placeholder="First name"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        name="lastName"
                        value={formData.lastName}
                        onChange={handleInputChange}
                        placeholder="Last name"
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="Enter your email"
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="signup-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={handleInputChange}
                        placeholder="Create a password"
                        required
                        minLength={12}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Password must be at least 12 characters and include uppercase, lowercase, a number, and a symbol.
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>I am a:</Label>
                    <div className="flex gap-4">
                      <label className="flex items-center space-x-2">
                        <input
                          type="radio"
                          name="role"
                          value="patient"
                          checked={formData.role === 'patient'}
                          onChange={(e) => setFormData({
                            ...formData,
                            role: e.target.value as 'patient' | 'doctor'
                          })}
                          className="w-4 h-4 text-medical-blue"
                        />
                        <span className="text-sm text-medical-dark">Patient</span>
                      </label>
                      <label className="flex items-center space-x-2">
                        <input
                          type="radio"
                          name="role"
                          value="doctor"
                          checked={formData.role === 'doctor'}
                          onChange={(e) => setFormData({
                            ...formData,
                            role: e.target.value as 'patient' | 'doctor'
                          })}
                          className="w-4 h-4 text-medical-blue"
                        />
                        <span className="text-sm text-medical-dark">Doctor</span>
                      </label>
                    </div>
                  </div>

                  {formData.role === 'doctor' && (
                    <div className="space-y-4 rounded-lg border border-border bg-muted/40 p-4">
                      <p className="text-xs text-muted-foreground">
                        We check every doctor's registration before giving access to patient data.
                      </p>
                      <div className="space-y-2">
                        <Label htmlFor="registration-council">Registered with</Label>
                        <select
                          id="registration-council"
                          name="registrationCouncil"
                          required
                          value={formData.registrationCouncil}
                          onChange={(e) => setFormData({
                            ...formData,
                            registrationCouncil: e.target.value as RegistrationCouncil
                          })}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <option value="" disabled>Choose a council</option>
                          {(Object.keys(COUNCILS) as RegistrationCouncil[]).map((code) => (
                            <option key={code} value={code}>
                              {COUNCILS[code].label} ({COUNCILS[code].country})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="registration-number">Registration number</Label>
                        <Input
                          id="registration-number"
                          name="registrationNumber"
                          value={formData.registrationNumber}
                          onChange={handleInputChange}
                          placeholder={formData.registrationCouncil ? COUNCILS[formData.registrationCouncil].numberHint : 'Your practitioner registration number'}
                          required
                          minLength={3}
                          maxLength={40}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formData.registrationCouncil === 'BHPC'
                          ? 'After you sign in, you\'ll be asked to upload your BHPC certificate. We need it to verify you.'
                          : 'After you sign in, you can upload your registration certificate to speed up the review.'}
                      </p>
                    </div>
                  )}
                  
                  <Button 
                    type="submit" 
                    className="w-full" 
                    variant="hero"
                    disabled={loading}
                  >
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        
        <p className="text-center text-sm text-medical-gray mt-6">
          By signing up, you agree to our{' '}
          <Link to="/terms" className="text-medical-blue underline-offset-4 hover:underline">Terms of Service</Link> and{' '}
          <Link to="/privacy" className="text-medical-blue underline-offset-4 hover:underline">Privacy Policy</Link>.
          <br />
          Built with POPIA and DPA data-protection requirements in mind.
        </p>
      </div>
    </div>
  );
};

export default Auth;
