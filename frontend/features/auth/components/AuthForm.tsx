import "@/styles/pages/auth.css";
import React from "react";
import { Card } from "@/components/ui/Card";

interface AuthFormProps {
  title: string;
  description?: string;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthForm({
  title,
  description,
  onSubmit,
  children,
  footer,
}: AuthFormProps) {
  return (
    <Card className="ct-auth-card">
      <div className="mb-6">
        <h2 className="ct-auth-card__title">{title}</h2>
        {description && <p className="ct-auth-card__desc">{description}</p>}
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {children}
      </form>

      {footer && <div className="ct-auth-card__footer">{footer}</div>}
    </Card>
  );
}

export default AuthForm;
