import { useState, useEffect } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  User, 
  MapPin, 
  Tag, 
  Image as ImageIcon, 
  Check, 
  ChevronRight, 
  ChevronLeft,
  Loader2,
  X
} from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface ProfileCompletionWizardProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete?: () => void;
}

const ProfileCompletionWizard = ({ isOpen, onOpenChange, onComplete }: ProfileCompletionWizardProps) => {
  const { profile, updateProfile, uploadImage: uploadAvatar, loading: profileLoading } = useProfile();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    full_name: "",
    bio: "",
    country: "",
    city: "",
    tags: [] as string[],
    newTag: ""
  });

  const isArtist = profile?.role === 'artist' || profile?.role === 'premium';
  const totalSteps = isArtist ? 4 : 3;

  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || "",
        bio: profile.bio || "",
        country: profile.country || "",
        city: profile.city || "",
        tags: Array.isArray(profile.tags) ? profile.tags : [],
        newTag: ""
      });
    }
  }, [profile]);

  const handleUpdate = async () => {
    setIsSubmitting(true);
    try {
      const { error } = await updateProfile({
        full_name: formData.full_name,
        bio: formData.bio,
        country: formData.country,
        city: formData.city,
        tags: formData.tags
      });

      if (error) throw (typeof error === 'string' ? new Error(error) : error);
      
      if (step < totalSteps) {
        setStep(step + 1);
      } else {
        toast({
          title: "Profile complete",
          description: "Your profile is live and ready to be found.",
        });
        onOpenChange(false);
        if (onComplete) onComplete();
      }
    } catch (error: any) {
      toast({
        title: "Update failed",
        description: error.message || "Failed to save changes",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const publicUrl = await uploadAvatar(file, 'avatar');
      if (!publicUrl) throw new Error("Image upload failed");
      
      toast({
        title: "Photo updated",
        description: "Your profile picture has been changed.",
      });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload image",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  const addTag = () => {
    if (formData.newTag.trim() && !formData.tags.includes(formData.newTag.trim())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, formData.newTag.trim()],
        newTag: ""
      });
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(t => t !== tagToRemove)
    });
  };

  const progress = (step / totalSteps) * 100;

  const StepIndicator = () => (
    <div className="flex items-center justify-between mb-8 px-2">
      {Array.from({ length: totalSteps }).map((_, i) => (
        <div key={i} className="flex items-center">
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-200 ease-apple",
              step > i + 1 ? "bg-success text-success-foreground" :
              step === i + 1 ? "bg-primary text-primary-foreground ring-4 ring-primary/20" :
              "bg-muted text-muted-foreground"
            )}
          >
            {step > i + 1 ? <Check className="size-icon-md" /> : i + 1}
          </div>
          {i < totalSteps - 1 && (
            <div className={cn(
              "mx-2 h-1 w-full min-w-[20px] rounded-full bg-muted sm:mx-4 sm:min-w-[40px]",
              step > i + 1 && "bg-success"
            )} />
          )}
        </div>
      ))}
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden rounded-2xl border-none p-0 shadow-token-lg sm:max-w-[500px]">
        {/* Canonical brand gradient — not a second purple invented here. */}
        <div className="bg-brand-gradient p-6 text-primary-foreground sm:p-8">
          <DialogTitle className="mb-2 text-2xl font-bold leading-tight tracking-tight text-primary-foreground sm:text-3xl">
            {step === 1 ? "Personal details" :
             step === 2 ? "Professional bio" :
             step === 3 ? "Your location" :
             "Areas of expertise"}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-primary-foreground/80">
            {step === 1 ? "Builds trust with clients — about 30 seconds." :
             step === 2 ? "Helps people find you — about a minute." :
             step === 3 ? "Puts you in local searches — about 30 seconds." :
             "Gets you matched with relevant projects — about 2 minutes."}
          </DialogDescription>

          <div className="mt-6">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-xs font-medium text-primary-foreground/80 tabular-nums">
                Step {step} of {totalSteps}
              </span>
              <span className="text-xs font-semibold tabular-nums">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2 bg-primary-foreground/20" />
          </div>
        </div>

        <div className="max-h-[70vh] overflow-y-auto bg-card p-6 sm:p-8">
          <StepIndicator />

          <div className="space-y-6 animate-in fade-in duration-200">
            {step === 1 && (
              <div className="space-y-6">
                <div className="mb-4 flex flex-col items-center justify-center gap-3">
                  <div className="group relative">
                    <Avatar className="h-24 w-24 border-4 border-border shadow-token-sm">
                      <AvatarImage src={profile?.avatar_url || ""} />
                      <AvatarFallback className="bg-muted text-2xl font-bold text-muted-foreground">
                        {formData.full_name?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <label
                      htmlFor="avatar-upload"
                      className="absolute -bottom-1 -right-1 grid h-11 w-11 cursor-pointer place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-token-sm transition-colors duration-200 ease-apple hover:bg-primary/90"
                    >
                      {isUploading ? <Loader2 className="size-icon-md animate-spin" /> : <ImageIcon className="size-icon-md" />}
                      <span className="sr-only">Upload a profile photo</span>
                      <input type="file" id="avatar-upload" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">A photo makes your profile far more likely to be opened.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="full_name" className="text-sm font-medium text-foreground">Full name</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 size-icon-md -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="full_name"
                      placeholder="e.g. Leonardo da Vinci"
                      autoComplete="name"
                      value={formData.full_name}
                      onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                      className="h-11 rounded-xl pl-10"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="bio" className="text-sm font-medium text-foreground">Professional bio</Label>
                  <Textarea
                    id="bio"
                    placeholder="Briefly describe your creative background and style…"
                    value={formData.bio}
                    onChange={(e) => setFormData({...formData, bio: e.target.value})}
                    className="min-h-[150px] resize-none rounded-xl p-4"
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="country" className="text-sm font-medium text-foreground">Country</Label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 size-icon-md -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="country"
                      placeholder="e.g. Italy"
                      autoComplete="country-name"
                      value={formData.country}
                      onChange={(e) => setFormData({...formData, country: e.target.value})}
                      className="h-11 rounded-xl pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city" className="text-sm font-medium text-foreground">City (optional)</Label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 size-icon-md -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="city"
                      placeholder="e.g. Florence"
                      autoComplete="address-level2"
                      value={formData.city}
                      onChange={(e) => setFormData({...formData, city: e.target.value})}
                      className="h-11 rounded-xl pl-10"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && isArtist && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="skill-input" className="text-sm font-medium text-foreground">Skills and specialisations</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 size-icon-md -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="skill-input"
                        placeholder="e.g. Oil painting, 3D modelling"
                        value={formData.newTag}
                        onChange={(e) => setFormData({...formData, newTag: e.target.value})}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                        className="h-11 rounded-xl pl-10"
                      />
                    </div>
                    <Button onClick={addTag} type="button" variant="secondary" className="h-11 rounded-xl px-4">
                      Add skill
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {formData.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-accent py-1 pl-3 pr-1 text-xs font-medium text-accent-foreground"
                    >
                      {tag}
                      {/* Was a tick, which reads as "confirm", on a control that removes. */}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        aria-label={`Remove ${tag}`}
                        className="grid h-6 w-6 place-items-center rounded-full text-accent-foreground/60 transition-colors duration-200 ease-apple hover:bg-accent-foreground/10 hover:text-accent-foreground"
                      >
                        <X className="size-icon-xs" />
                      </button>
                    </span>
                  ))}
                  {formData.tags.length === 0 && (
                    <p className="w-full rounded-xl border border-dashed border-border bg-muted/30 py-4 text-center text-sm text-muted-foreground">
                      Add at least one skill so clients can find you.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col gap-3 border-t border-border bg-muted/20 p-6 sm:flex-row sm:p-8 sm:pt-4">
          {step > 1 && (
            <Button
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setStep(step - 1)}
              className="h-12 flex-1 rounded-xl sm:flex-none"
            >
              <ChevronLeft className="mr-2 size-icon-md" />
              Back
            </Button>
          )}
          <Button
            className="group h-12 flex-1 rounded-xl"
            onClick={handleUpdate}
            disabled={(step === 1 && !formData.full_name) || (step === 2 && !formData.bio) || (step === 4 && isArtist && formData.tags.length === 0)}
            loading={isSubmitting}
            loadingText="Saving…"
          >
            {!isSubmitting && (
              <>
                {step === totalSteps ? "Finish setup" : "Save and continue"}
                {step < totalSteps && <ChevronRight className="ml-2 size-icon-md transition-transform duration-200 ease-apple group-hover:translate-x-0.5" />}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileCompletionWizard;
