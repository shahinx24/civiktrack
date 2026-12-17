"use client";

import "@/styles/pages/workspace.css";
import "@/styles/components/button.css";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card, StatCard } from "@/components/ui/Card";
import { BackendNotice, EmptyState } from "@/components/ui/StateBlocks";
import { useAuth } from "@/features/auth/hooks/useAuth";

export default function AuthorizedDashboardPage() {
  const { account } = useAuth();

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Department Personnel Dashboard"
        subtitle={`Welcome${
          account?.name ? `, ${account.name}` : ""
        }. Complaints are strictly scoped to your approved department and jurisdiction.`}
        actions={
          <Link href="/authorized/complaints" className="ct-btn ct-btn--primary ct-btn--md">
            View Assigned Complaints →
          </Link>
        }
      />

      <BackendNotice
        title="Authorized personnel complaint & responsibility endpoints are not yet implemented"
        description="Your account is authenticated and role-protected. Assigned complaints, jurisdiction/department records (Responsibility), status transitions, and notifications will populate once the backend personnel APIs are added."
        missingEndpoints={[
          "GET /api/authorized/responsibilities",
          "GET /api/authorized/issues",
          "PATCH /api/authorized/issues/:id/status",
          "GET /api/notifications",
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Assigned" value="—" sublabel="Active assignments" icon="▤" accent="blue" />
        <StatCard label="In Progress" value="—" sublabel="Work ongoing" icon="◷" accent="amber" />
        <StatCard label="Awaiting Resources" value="—" sublabel="Recorded delays" icon="⏳" accent="purple" />
        <StatCard label="Resolved" value="—" sublabel="Completed" icon="✓" accent="teal" />
        <StatCard label="Expired" value="—" sublabel="Locked past deadline" icon="!" accent="red" />
      </div>

      <div className="ct-workspace-split">
        <EmptyState
          title="No assigned complaints loaded"
          description="Assigned complaints within your approved department and area will appear here once GET /api/authorized/issues is implemented."
        />

        <Card className="ct-summary-card">
          <div className="ct-summary-card__head">
            <h2 className="ct-summary-card__title">Handling & Deadline Rules</h2>
            <Badge variant="blue">Policy</Badge>
          </div>
          <ul className="ct-policy-list">
            <li className="ct-policy-item">
              • Only complaints matching your approved <code className="font-mono">Responsibility</code> department and jurisdiction are accessible.
            </li>
            <li className="ct-policy-item">
              • Deadlines are set automatically from the issue category&apos;s backend configuration and do not reset on status changes.
            </li>
            <li className="ct-policy-item ct-policy-item--warn">
              • Once a complaint reaches <code className="font-mono">expired</code> status, personnel cannot update or recall it unless reopened by the MLA.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
