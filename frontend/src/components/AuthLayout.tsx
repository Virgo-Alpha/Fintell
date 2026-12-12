import type { ReactNode } from "react";

export function AuthLayout({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-5 py-14 sm:px-8 md:grid-cols-[1fr_400px] md:py-24">
      <div className="animate-rise">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          {eyebrow}
        </p>
        <h1 className="mt-4 font-display text-5xl font-medium leading-[1.05] tracking-tight text-balance">
          {title}
        </h1>
        <div className="mt-6 max-w-md font-display text-lg leading-relaxed text-muted-foreground">
          {intro}
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}

export function FieldError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}
