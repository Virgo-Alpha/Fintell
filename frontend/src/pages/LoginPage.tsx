import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import { useAuth } from "@/features/auth/AuthContext";
import { useServices } from "@/features/services/ServicesContext";
import { applyServiceFieldErrors } from "@/lib/form-errors";
import { getSafeReturnPath } from "@/lib/markdown";
import { AuthLayout, FieldError } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [sp] = useSearchParams();
  const nextPath = getSafeReturnPath(sp.get("next"));
  const navigate = useNavigate();
  const { login } = useAuth();
  const services = useServices();
  const [banner, setBanner] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      await login(values);
      navigate(nextPath, { replace: true });
    } catch (err) {
      setBanner(
        applyServiceFieldErrors(err, setError, ["username", "password"]),
      );
    }
  });

  return (
    <AuthLayout
      eyebrow="Sign in"
      title="Welcome back to the page."
      intro="Pick up the draft you left, or publish the one you finished."
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-5 rounded-lg border bg-card p-7"
      >
        {banner && (
          <div
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            data-testid="text-login-error"
          >
            {banner}
          </div>
        )}
        <div>
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            autoComplete="username"
            className="mt-1.5"
            aria-invalid={!!errors.username}
            {...register("username")}
            data-testid="input-username"
          />
          <FieldError message={errors.username?.message} />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className="mt-1.5"
            aria-invalid={!!errors.password}
            {...register("password")}
            data-testid="input-password"
          />
          <FieldError message={errors.password?.message} />
        </div>
        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
          data-testid="button-login"
        >
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          New to Fintell?{" "}
          <Link
            to={`/register${sp.get("next") ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="text-primary hover:underline"
            data-testid="link-register"
          >
            Create an account
          </Link>
        </p>
      </form>
      {services.demoAccounts && services.demoAccounts.length > 0 && (
        <section
          aria-labelledby="demo-title"
          className="mt-6 rounded-lg border border-dashed p-5"
          data-testid="demo-accounts"
        >
          <h2
            id="demo-title"
            className="font-mono text-xs uppercase tracking-[0.15em] text-primary"
          >
            Test Accounts (Local)
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Select an account to fill in its synthetic test credentials.
          </p>
          <ul className="mt-4 space-y-3">
            {services.demoAccounts.map((a) => (
              <li
                key={a.username}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium">
                    {a.displayName}{" "}
                    <span className="text-muted-foreground">
                      · {a.roleNote}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {a.username} / {a.password}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setValue("username", a.username);
                    setValue("password", a.password);
                  }}
                  data-testid={`button-fill-${a.username}`}
                >
                  Use
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AuthLayout>
  );
}
