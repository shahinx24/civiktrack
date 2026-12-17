"use client";

import "@/styles/pages/workspace.css";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { SelectInput, TextInput } from "@/components/ui/Input";
import { BackendNotice, EmptyState } from "@/components/ui/StateBlocks";

export default function AuthorizedComplaintsPage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Assigned Complaints"
        subtitle="Review and update complaints assigned to your department and jurisdiction."
      />

      <BackendNotice
        title="Assigned complaints and status update endpoints are not yet implemented"
        description="Status updates (under_review, under_inspection, in_progress, awaiting_resources, resolved, rejected) and IssueAssignment actions require backend personnel endpoints. Expired complaints remain read-only for personnel."
        missingEndpoints={[
          "GET /api/authorized/issues",
          "GET /api/authorized/issues/:id",
          "PATCH /api/authorized/issues/:id/status",
        ]}
      />

      <FilterBar>
        <TextInput disabled placeholder="Search by issue number or title..." />
        <SelectInput disabled defaultValue="">
          <option value="">All statuses</option>
        </SelectInput>
        <SelectInput disabled defaultValue="">
          <option value="">All wards / areas</option>
        </SelectInput>
      </FilterBar>

      <EmptyState
        title="No assigned issues available"
        description="Once backend personnel assignment routes are created, you will be able to inspect complaint details, update progress, and upload resolution evidence here."
      />
    </div>
  );
}
