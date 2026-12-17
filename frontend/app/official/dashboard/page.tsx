"use client";

import "@/styles/pages/workspace.css";
import "@/styles/components/button.css";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card, StatCard } from "@/components/ui/Card";
import { BackendNotice, EmptyState } from "@/components/ui/StateBlocks";
import { useAuth } from "@/features/auth/hooks/useAuth";

export default function OfficialDashboardPage() {
  const { account } = useAuth();

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Overview"
        subtitle={`Welcome${
          account?.name ? `, ${account.name}` : ""
        }. Monitor complaints, overdue cases, and personnel requests in your constituency.`}
        actions={
          <>
            <Link href="/official/approvals" className="ct-btn ct-btn--outline ct-btn--sm">
              Personnel Requests
            </Link>
            <Link href="/official/complaints" className="ct-btn ct-btn--primary ct-btn--sm">
              Monitor Complaints →
            </Link>
          </>
        }
      />

      <BackendNotice
        title="Some MLA oversight APIs are not yet implemented"
        description="Personnel requests, approvals, and constituency personnel are available. Complaint monitoring and dashboard statistics still require backend endpoints. MLAs are strictly scoped to their assigned constituency and do not have platform-wide admin access."
        missingEndpoints={[
          "GET /api/official/dashboard/stats",
          "GET /api/official/issues",
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Constituency Issues" value="—" sublabel="Total reported" icon="▤" accent="blue" />
        <StatCard label="Resolved" value="—" sublabel="Completed cases" icon="✓" accent="teal" />
        <StatCard label="In Progress" value="—" sublabel="Active department work" icon="◷" accent="amber" />
        <StatCard label="Expired / Overdue" value="—" sublabel="Needs MLA review" icon="!" accent="red" />
        <StatCard label="Pending Personnel" value="—" sublabel="Awaiting MLA approval" icon="✓" accent="purple" />
      </div>

      <div className="ct-workspace-split">
        <EmptyState
          title="No constituency complaints loaded"
          description="Complaints within your assigned constituency will appear here once GET /api/official/issues is implemented."
        />

        <Card className="ct-summary-card">
          <div className="ct-summary-card__head">
            <h2 className="ct-summary-card__title">MLA Authority Scope</h2>
            <Badge variant="purple">Authorized Official</Badge>
          </div>
          <ul className="ct-policy-list">
            <li className="ct-policy-item">
              • Approve or reject <code className="font-mono">authorized</code> personnel registration, jurisdiction, and permission requests within your constituency.
            </li>
            <li className="ct-policy-item">
              • Monitor overdue and expired complaints and authorize reopening (<code className="font-mono">reopenedBy</code>) where justified.
            </li>
            <li className="ct-policy-item">
              • Platform-level admin actions (approving other MLAs or global config) remain restricted to Admin.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
