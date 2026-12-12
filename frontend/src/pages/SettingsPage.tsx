import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordFormValues,
  type UpdateProfileFormValues,
} from "@/features/auth/schemas";
import { useAuth } from "@/features/auth/AuthContext";
import { useServices } from "@/features/services/ServicesContext";
import { applyServiceFieldErrors } from "@/lib/form-errors";
import { FieldError } from "@/components/AuthLayout";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-6 border-t py-10 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="font-display text-2xl font-medium">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { user, updateProfile, changePassword, refreshUser } = useAuth();
  const services = useServices();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [profileBanner, setProfileBanner] = useState<string | null>(null);
  const [pwBanner, setPwBanner] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const profile = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    values: { display_name: user?.display_name ?? "", bio: user?.bio ?? "" },
  });
  const pw = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      new_password_confirm: "",
    },
  });
  const bio = profile.watch("bio") ?? "";

  const saveProfile = profile.handleSubmit(async (values) => {
    setProfileBanner(null);
    try {
      await updateProfile(values);
      toast({ title: "Profile updated" });
    } catch (err) {
      setProfileBanner(
        applyServiceFieldErrors(err, profile.setError, ["display_name", "bio"]),
      );
    }
  });
  const savePw = pw.handleSubmit(async (values) => {
    setPwBanner(null);
    try {
      const res = await changePassword(values);
      pw.reset();
      toast({ title: "Password changed", description: res.message });
    } catch (err) {
      setPwBanner(
        applyServiceFieldErrors(err, pw.setError, [
          "current_password",
          "new_password",
          "new_password_confirm",
        ]),
      );
    }
  });
  const doReset = async () => {
    if (!services.resetDemoData) return;
    setResetting(true);
    try {
      services.resetDemoData();
      queryClient.clear();
      await refreshUser();
      toast({ title: "Demo data reset" });
    } finally {
      setResetting(false);
      setResetOpen(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
        Account
      </p>
      <h1 className="mt-3 mb-10 font-display text-5xl font-medium tracking-tight">
        Settings
      </h1>

      <Section
        title="Profile"
        desc="How readers see you on your public author page."
      >
        <form onSubmit={saveProfile} noValidate className="space-y-5">
          {profileBanner && (
            <div
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {profileBanner}
            </div>
          )}
          <div
            className="rounded-md bg-muted px-4 py-3 text-sm"
            data-testid="text-email"
          >
            <div className="text-xs text-muted-foreground">Private email</div>
            <div className="mt-0.5 font-mono">{user.email}</div>
            <div className="mt-1 text-xs text-muted-foreground">
              Never shown on public profiles.
            </div>
          </div>
          <div>
            <Label htmlFor="display_name">Display name</Label>
            <Input
              id="display_name"
              className="mt-1.5"
              {...profile.register("display_name")}
              data-testid="input-display-name"
            />
            <FieldError
              message={profile.formState.errors.display_name?.message}
            />
          </div>
          <div>
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              rows={4}
              className="mt-1.5 font-display text-base"
              {...profile.register("bio")}
              data-testid="input-bio"
            />
            <div className="mt-1 flex justify-between text-xs">
              <FieldError message={profile.formState.errors.bio?.message} />
              <span
                className={cn(
                  "ml-auto font-mono text-muted-foreground",
                  bio.length > 500 && "text-destructive",
                )}
                data-testid="text-bio-count"
              >
                {bio.length}/500
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="submit"
              disabled={profile.formState.isSubmitting}
              data-testid="button-save-profile"
            >
              {profile.formState.isSubmitting ? "Saving…" : "Save profile"}
            </Button>
            <Link
              to={`/authors/${user.username}`}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              View public profile
            </Link>
          </div>
        </form>
      </Section>

      <Section title="Password" desc="Use at least eight characters.">
        <form onSubmit={savePw} noValidate className="space-y-5">
          {pwBanner && (
            <div
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {pwBanner}
            </div>
          )}
          {(
            [
              ["current_password", "Current password", "current-password"],
              ["new_password", "New password", "new-password"],
              ["new_password_confirm", "Confirm new password", "new-password"],
            ] as const
          ).map(([name, label, auto]) => (
            <div key={name}>
              <Label htmlFor={name}>{label}</Label>
              <Input
                id={name}
                type="password"
                autoComplete={auto}
                className="mt-1.5"
                {...pw.register(name)}
                data-testid={`input-${name.replace(/_/g, "-")}`}
              />
              <FieldError message={pw.formState.errors[name]?.message} />
            </div>
          ))}
          <Button
            type="submit"
            variant="outline"
            disabled={pw.formState.isSubmitting}
            data-testid="button-change-password"
          >
            {pw.formState.isSubmitting ? "Updating…" : "Change password"}
          </Button>
        </form>
      </Section>

      {services.resetDemoData && (
        <Section title="Demo Controls" desc="Development and mock mode only.">
          <div className="rounded-md border border-dashed p-5">
            <p className="text-sm text-muted-foreground">
              Restore the seeded synthetic articles and accounts. Anything you
              created in this session will be discarded.
            </p>
            <Button
              className="mt-4"
              variant="destructive"
              onClick={() => setResetOpen(true)}
              data-testid="button-reset-demo"
            >
              Reset demo data
            </Button>
          </div>
        </Section>
      )}

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="All mock articles, accounts, and sessions return to their seeded state."
        confirmLabel="Reset"
        destructive
        pending={resetting}
        onConfirm={() => void doReset()}
      />
    </div>
  );
}
