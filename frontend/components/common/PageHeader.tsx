import "@/styles/components/state-blocks.css";
import React from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="ct-page-header">
      <div>
        <h1 className="ct-page-header__title">{title}</h1>
        {subtitle && <p className="ct-page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ct-page-header__actions">{actions}</div>}
    </div>
  );
}
