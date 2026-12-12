import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/features/auth/schemas";
import { useAuth } from "@/features/auth/AuthContext";
import { useServices } from "@/features/services/ServicesContext";
import { applyServiceFieldErrors } from "@/lib/form-errors";
import { getSafeReturnPath } from "@/lib/markdown";
import { AuthLayout, FieldError } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FIELDS = [
  "username",
  "email",
  "display_name",
  "password",
  "password_confirm",
] as const;

export default function RegisterPage() {
  const [sp] = useSearchParams();
  const nextPath = getSafeReturnPath(sp.get("next"));
  const navigate = useNavigate();
  const { register: signUp } = useAuth();
  const services = useServices();
  const [banner, setBanner] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      display_name: "",
      password: "",
      password_confirm: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      await signUp({
        ...values,
        display_name: values.display_name || undefined,
      });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setBanner(applyServiceFieldErrors(err, setError, FIELDS));
    }
  });

  const field = (
    name: (typeof FIELDS)[number],
    label: string,
    type = "text",
    auto?: string,
    hint?: string,
  ) => (
    <div>
      <Label htmlFor={name}>
        {label}
        {hint && (
          <span className="ml-1 font-normal text-muted-foreground">{hint}</span>
        )}
      </Label>
      <Input
        id={name}
        type={type}
        autoComplete={auto}
        className="mt-1.5"
        aria-invalid={!!errors[name]}
        {...register(name)}
        data-testid={`input-${name.replace("_", "-")}`}
      />
      <FieldError message={errors[name]?.message} />
    </div>
  );

  return (
    <AuthLayout
      eyebrow="Get started"
      title="A desk of your own."
      intro="Drafts stay private until you decide otherwise. Your email is never shown on your public profile."
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4 rounded-lg border bg-card p-7"
      >
        {banner && (
          <div
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            data-testid="text-register-error"
          >
            {banner}
          </div>
        )}
        {field("username", "Username", "text", "username")}
        {field("email", "Email", "email", "email")}
        {field("display_name", "Display name", "text", "name", "(optional)")}
        {field("password", "Password", "password", "new-password")}
        {field(
          "password_confirm",
          "Confirm password",
          "password",
          "new-password",
        )}
        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
          data-testid="button-register"
        >
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
        {services.mode === "mock" && (
          <p
            className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground"
            data-testid="note-mock-register"
          >
            Mock mode: new accounts are stored in memory only and reset when the
            page reloads.
          </p>
        )}
        <p className="text-center text-sm text-muted-foreground">
          Already writing here?{" "}
          <Link
            to={`/login${sp.get("next") ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="text-primary hover:underline"
            data-testid="link-login"
          >
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
