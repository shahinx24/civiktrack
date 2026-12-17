"use client";

import "@/styles/pages/workspace.css";
import { PageHeader } from "@/components/common/PageHeader";
import { BackendNotice, EmptyState } from "@/components/ui/StateBlocks";

export default function OfficialReportsPage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Reports & Analytics"
        subtitle="Department-level resolution trends, SLA compliance, and overdue breakdowns for your constituency."
      />

      <BackendNotice
        title="Constituency analytics endpoints are not yet implemented"
        description="Real department and local-body resolution metrics will display here once backend aggregation endpoints are added. No synthetic chart figures are rendered."
        missingEndpoints={[
          "GET /api/official/reports/summary",
          "GET /api/official/reports/departments",
        ]}
      />

      <EmptyState
        title="No report data available"
        description="Constituency-level analytics will render here once backed by real API metrics."
      />
    </div>
  );
}
