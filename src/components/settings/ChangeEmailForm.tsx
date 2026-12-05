import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/shared';
import { Mail, CheckCircle } from 'lucide-react';

const ChangeEmailForm = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [newEmail, setNewEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  // Field-level messages so the reason sits beside the box that caused it.
  const [newEmailError, setNewEmailError] = useState<string | undefined>();
  const [confirmEmailError, setConfirmEmailError] = useState<string | undefined>();

  const handleSubmit = async (e: React.FormEvent) => {
    // Prevent default form submission - fixes mobile refresh issue
    e.preventDefault();
    e.stopPropagation();

    setNewEmailError(undefined);
    setConfirmEmailError(undefined);

    if (!newEmail) {
      setNewEmailError("Enter the address you want to move to.");
      return;
    }

    // Basic format validation
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(newEmail)) {
      setNewEmailError("That doesn't look like an email address.");
      return;
    }

    if (newEmail === user?.email) {
      setNewEmailError("This is already your current email address.");
      return;
    }

    if (!confirmEmail) {
      setConfirmEmailError("Retype the new address to confirm it.");
      return;
    }

    if (newEmail !== confirmEmail) {
      setConfirmEmailError("This doesn't match the address above. Retype it.");
      return;
    }

    setLoading(true);

    try {
      // Uniqueness check against profiles
      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', newEmail)
        .limit(1);
      if (existing && existing.length > 0) {
        setNewEmailError("That address is already used by another account.");
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.updateUser({
        email: newEmail,
      });

      if (error) throw error;

      if (user?.id) {
        await supabase
          .from('profiles')
          .update({ email: newEmail, updated_at: new Date().toISOString() })
          .eq('id', user.id);
        await supabase.from('project_activity_logs').insert({
          project_id: null,
          milestone_id: null,
          user_id: user.id,
          action: 'email_changed',
          details: { newEmail },
        });
      }
      
      setEmailSent(true);
      toast({
        title: "Verification email sent",
        description: "Please check your new email inbox and click the confirmation link.",
      });
    } catch (err: any) {
      console.error('Error updating email:', err);
      setNewEmailError(
        err.message || "We couldn't start the change. Please try again in a moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (emailSent) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-primary" aria-hidden />
            Verification email sent
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground text-pretty">
            We've sent a confirmation link to <strong>{newEmail}</strong>.
            Please click the link in that email to complete the change.
          </p>
          <p className="text-sm text-muted-foreground">
            Your current email ({user?.email}) will remain active until you confirm the new one.
          </p>
          <Button
            variant="outline"
            className="min-h-[44px]"
            onClick={() => {
              setEmailSent(false);
              setNewEmail('');
              setConfirmEmail('');
            }}
          >
            Use a different email address
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5" aria-hidden />
          Change email address
        </CardTitle>
        <CardDescription>
          Update your account email address. A verification link will be sent to your new email.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Not a field, so it gets a plain term/value pair, not a <Label>. */}
          <div>
            <p className="text-xs text-muted-foreground">Current email</p>
            <p className="text-sm font-medium text-foreground">{user?.email}</p>
          </div>

          <FormField id="new-email" label="New email address" error={newEmailError}>
            <Input
              type="email"
              autoComplete="email"
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value);
                if (newEmailError) setNewEmailError(undefined);
              }}
              placeholder="name@example.com"
              disabled={loading}
            />
          </FormField>

          <FormField
            id="confirm-email"
            label="Confirm new email address"
            error={confirmEmailError}
          >
            <Input
              type="email"
              autoComplete="email"
              value={confirmEmail}
              onChange={(e) => {
                setConfirmEmail(e.target.value);
                if (confirmEmailError) setConfirmEmailError(undefined);
              }}
              placeholder="name@example.com"
              disabled={loading}
            />
          </FormField>

          <Button
            type="submit"
            className="min-h-[44px]"
            disabled={!newEmail || !confirmEmail}
            loading={loading}
            loadingText="Sending email…"
          >
            Send verification email
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default ChangeEmailForm;
