import "@/styles/pages/workspace.css";
import { AccountSummaryCard } from "@/components/common/AccountSummaryCard";
import { PageHeader } from "@/components/common/PageHeader";

export const instant = false;

export default function ResidentProfilePage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="My Profile"
        subtitle="View and update your account contact details."
      />
      <AccountSummaryCard
        roleTitle="Resident Account Details"
        badgeText="Resident"
      />
    </div>
  );
}
