import { Button } from "@/components/ui/button";
import { Chrome } from "lucide-react";

interface SocialLoginButtonsProps {
  onSocialSignup: (provider: string) => void;
}

const SocialLoginButtons = ({
  onSocialSignup
}: SocialLoginButtonsProps) => {
  return (
    <>
      <div className="mb-6">
        <Button 
          variant="outline" 
          type="button"
          onClick={() => onSocialSignup("Google")} 
          className="w-full flex items-center justify-center gap-2 text-sm min-h-[44px] px-4"
        >
          <Chrome className="h-5 w-5 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>Sign up with Google</span>
        </Button>
      </div>

      <div className="flex items-center my-4">
        <div className="flex-1 border-t border-border"></div>
        <div className="px-3 text-xs sm:text-sm text-muted-foreground whitespace-nowrap">or sign up with email</div>
        <div className="flex-1 border-t border-border"></div>
      </div>
    </>
  );
};

export default SocialLoginButtons;