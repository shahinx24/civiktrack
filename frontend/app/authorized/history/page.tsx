"use client";

import "@/styles/pages/workspace.css";
import { PageHeader } from "@/components/common/PageHeader";
import { BackendNotice, EmptyState } from "@/components/ui/StateBlocks";

export default function AuthorizedHistoryPage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Complaint Update History"
        subtitle="Chronological audit trail of status transitions and resolution notes recorded by you."
      />

      <BackendNotice
        title="Personnel update history endpoint is not yet implemented"
        description="Every complaint action is persisted in the IssueUpdate collection. A backend endpoint is needed to query updates authored by the authenticated personnel user."
        missingEndpoints={["GET /api/authorized/updates"]}
      />

      <EmptyState
        title="No history records loaded"
        description="Historical status changes and progress notes will appear here once GET /api/authorized/updates is available."
      />
    </div>
  );
}
