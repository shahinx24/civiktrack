"use client";

import "@/styles/pages/workspace.css";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { SelectInput, TextInput } from "@/components/ui/Input";
import { BackendNotice, EmptyState } from "@/components/ui/StateBlocks";

export default function OfficialComplaintsPage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Complaints & Overdue Monitoring"
        subtitle="Track active, overdue, and expired complaints across local bodies and departments in your constituency."
      />

      <BackendNotice
        title="Constituency complaint monitoring & reopening endpoints are not yet implemented"
        description="Monitoring complaints by local body, department, and expiry status—as well as MLA-authorized reopening of expired issues—requires dedicated backend official routes."
        missingEndpoints={[
          "GET /api/official/issues",
          "GET /api/official/issues/overdue",
          "PUT /api/official/issues/:id/reopen",
        ]}
      />

      <FilterBar>
        <TextInput disabled placeholder="Search by issue number or title..." />
        <SelectInput disabled defaultValue="">
          <option value="">All local bodies</option>
        </SelectInput>
        <SelectInput disabled defaultValue="">
          <option value="">All statuses (incl. Expired)</option>
        </SelectInput>
      </FilterBar>

      <EmptyState
        title="No constituency complaints loaded"
        description="Complaint monitoring rows and expired-issue reopening actions will appear here once backend routes are available."
      />
    </div>
  );
}
