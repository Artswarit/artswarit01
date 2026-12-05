import { Link, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Palette, Users, CheckCircle2 } from "lucide-react";

/** One anatomy and one selected-state mark for both cards, so neither reads
 *  as the "special" one. */
const ROLE_OPTIONS = [
  { value: "artist", label: "Artist", blurb: "Showcase & earn from your creativity", Icon: Palette },
  { value: "client", label: "Client", blurb: "Find & hire talented artists", Icon: Users },
] as const;

export interface SignupFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: string;
  acceptTerms: boolean;
}
interface SignupFormProps {
  formData: SignupFormData;
  handleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleRoleChange: (value: string) => void;
  handleTermsChange: (checked: boolean) => void;
  handleSubmit: (event: React.FormEvent) => void;
  loading?: boolean;
}
const SignupForm = ({
  formData,
  handleChange,
  handleRoleChange,
  handleTermsChange,
  handleSubmit,
  loading = false
}: SignupFormProps) => {
  const {
    toast
  } = useToast();
  const [searchParams] = useSearchParams();

  // Pre-select role from URL parameter
  useEffect(() => {
    const role = searchParams.get('role');
    if (role && (role === 'artist' || role === 'client') && !formData.role) {
      handleRoleChange(role);
    }
  }, [searchParams, formData.role, handleRoleChange]);
  const validateAndSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    // Validation - Role selection is mandatory
    if (!formData.role) {
      toast({
        title: "Please select a role",
        description: "You must choose either Artist or Client to continue.",
        variant: "destructive"
      });
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast({
        title: "Passwords do not match",
        description: "Please make sure your passwords match.",
        variant: "destructive"
      });
      return;
    }
    if (!formData.acceptTerms) {
      toast({
        title: "Terms not accepted",
        description: "Please accept the Terms of Service and Privacy Policy to continue.",
        variant: "destructive"
      });
      return;
    }
    if (formData.password.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive"
      });
      return;
    }
    handleSubmit(event);
  };
  return <form className="space-y-4 sm:space-y-6" onSubmit={validateAndSubmit}>
      <div className="space-y-3 sm:space-y-4">
        <div>
          <Label htmlFor="name" className="text-sm sm:text-base">Full name</Label>
          <Input id="name" name="name" type="text" autoComplete="name" placeholder="Jane Doe" value={formData.name} onChange={handleChange} required className="mt-1 h-11 sm:h-10 text-base" disabled={loading} />
        </div>
        <div>
          <Label htmlFor="email" className="text-sm sm:text-base">Email address</Label>
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="name@example.com" value={formData.email} onChange={handleChange} required className="mt-1 h-11 sm:h-10 text-base" disabled={loading} />
        </div>
        <div>
          <Label htmlFor="password" className="text-sm sm:text-base">Password</Label>
          <PasswordInput id="password" name="password" placeholder="••••••••" value={formData.password} onChange={handleChange} required className="mt-1 text-base" disabled={loading} autoComplete="new-password" />
        </div>
        <div>
          <Label htmlFor="confirmPassword" className="text-sm sm:text-base">Confirm password</Label>
          <PasswordInput id="confirmPassword" name="confirmPassword" placeholder="••••••••" value={formData.confirmPassword} onChange={handleChange} required className="mt-1 text-base" disabled={loading} autoComplete="new-password" />
        </div>
        <div>
          <div className="mb-3">
            <span id="role-group-label" className="block text-sm sm:text-base font-semibold text-foreground">
              I want to join as <span className="text-destructive" aria-hidden="true">*</span>
              <span className="sr-only">(required)</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-labelledby="role-group-label">
            {ROLE_OPTIONS.map(({ value, label, blurb, Icon }) => {
              const selected = formData.role === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={loading}
                  onClick={() => handleRoleChange(value)}
                  className={`relative p-4 rounded-xl border-2 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${selected ? 'border-primary bg-accent shadow-token-sm' : 'border-border hover:border-primary/50 hover:bg-accent/60'} ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className={`p-2 rounded-full ${selected ? 'bg-primary/20' : 'bg-muted'}`}>
                      <Icon className={`h-5 w-5 ${selected ? 'text-primary' : 'text-muted-foreground'}`} aria-hidden="true" />
                    </div>
                    <span className="font-semibold text-foreground">{label}</span>
                    <span className="text-xs text-muted-foreground">{blurb}</span>
                  </div>
                  {selected ? (
                    <CheckCircle2 className="absolute top-2 right-2 h-4 w-4 text-primary" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-start gap-3 py-1">
          <Checkbox 
            id="terms" 
            checked={formData.acceptTerms} 
            onCheckedChange={handleTermsChange} 
            required 
            disabled={loading}
          />
          <Label htmlFor="terms" className="text-xs sm:text-sm font-normal leading-relaxed cursor-pointer flex-1">
            I accept the{" "}
            <Link to="/terms-of-service" className="text-primary hover:underline font-bold">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link to="/privacy-policy" className="text-primary hover:underline font-bold">
              Privacy Policy
            </Link>
            <span className="text-destructive" aria-hidden="true"> *</span>
          </Label>
        </div>
      </div>

      <Button type="submit" className="w-full min-h-[44px] text-base font-medium" loading={loading} loadingText="Creating account…">
        Create account
      </Button>
    </form>;
};
export default SignupForm;