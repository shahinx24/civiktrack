import "@/styles/components/state-blocks.css";
import React from "react";
import { Card } from "@/components/ui/Card";

export function FilterBar({ children }: { children: React.ReactNode }) {
  return (
    <Card className="ct-filter-bar">
      <div className="ct-filter-bar__grid">{children}</div>
    </Card>
  );
}
