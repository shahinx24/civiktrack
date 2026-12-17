"use client";

import "@/styles/pages/workspace.css";
import { AccountSummaryCard } from "@/components/common/AccountSummaryCard";
import { PageHeader } from "@/components/common/PageHeader";

export default function AuthorizedProfilePage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Personnel Profile & Jurisdiction"
        subtitle="Your authenticated account details and assigned department scope."
      />
      <AccountSummaryCard
        roleTitle="Account Summary"
        badgeText="Authorized Personnel"
        noticeTitle="Active responsibility details are not yet available"
        noticeDescription="Fetching your approved designation, department, constituency, local body, and wards requires the backend responsibility endpoint."
        missingEndpoints={["GET /api/authorized/responsibilities"]}
      />
    </div>
  );
}
