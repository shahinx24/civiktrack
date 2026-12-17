import "@/styles/components/card.css";
import React from "react";

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return <div className={`ct-card ${className}`.trim()}>{children}</div>;
}

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
  accent?: "blue" | "teal" | "amber" | "red" | "purple";
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent = "teal",
}: StatCardProps) {
  return (
    <Card className="ct-stat-card">
      <div className="ct-stat-card__top">
        <span className="ct-stat-card__label">{label}</span>
        {icon && (
          <span className={`ct-stat-card__icon ct-stat-card__icon--${accent}`}>
            {icon}
          </span>
        )}
      </div>
      <div className="ct-stat-card__value">{value}</div>
      {sublabel && <p className="ct-stat-card__sub">{sublabel}</p>}
    </Card>
  );
}
