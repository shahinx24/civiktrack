"use client";

import { useCallback } from "react";
import "@/styles/pages/workspace.css";
import { AccountSummaryCard } from "@/components/common/AccountSummaryCard";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorAlert, LoadingState } from "@/components/ui/StateBlocks";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getAuthorizedResponsibilities,
  type AuthorizedResponsibility,
} from "@/features/authorized/services/authorizedService";

const displayName = (value: { name: string } | string | null | undefined) =>
  typeof value === "object" && value ? value.name : "—";

function ResponsibilityList() {
  const fetchResponsibilities = useCallback(
    async () => (await getAuthorizedResponsibilities({ limit: 100 })).data,
    []
  );
  const { data, loading, error, refresh } = useAsyncData(
    fetchResponsibilities,
    "Unable to load responsibility records."
  );
  const responsibilities = data as AuthorizedResponsibility[] | undefined;

  return (
    <section className="ct-workspace-section">
      <h2 className="mb-3 text-xl font-bold text-[#173b57]">Approved responsibilities</h2>
      {error && <ErrorAlert message={error} onRetry={() => { void refresh(); }} />}
      {loading ? <LoadingState message="Loading responsibility records..." /> : responsibilities?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {responsibilities.map((responsibility) => (
            <Card key={responsibility._id} className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-[#173b57]">{displayName(responsibility.departmentId)}</h3>
                <Badge variant={responsibility.status === "active" ? "green" : "slate"}>{responsibility.status}</Badge>
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="ct-profile-grid__label">Jurisdiction</dt>
                  <dd className="ct-profile-grid__value capitalize">{responsibility.jurisdictionLevel.replaceAll("_", " ")}</dd>
                </div>
                <div>
                  <dt className="ct-profile-grid__label">Local body</dt>
                  <dd className="ct-profile-grid__value">{displayName(responsibility.localBodyId)}</dd>
                </div>
                <div>
                  <dt className="ct-profile-grid__label">Wards / areas</dt>
                  <dd className="ct-profile-grid__value">{responsibility.areaIds.map(displayName).join(", ") || "All in jurisdiction"}</dd>
                </div>
                <div>
                  <dt className="ct-profile-grid__label">Categories</dt>
                  <dd className="ct-profile-grid__value">{responsibility.categoryIds.map(displayName).join(", ") || "All department categories"}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="No responsibility records" description="Your approved department and jurisdiction records will appear here." />
      )}
    </section>
  );
}

export default function AuthorizedProfilePage() {
  return (
    <div className="ct-workspace-section">
      <PageHeader title="Personnel Profile & Jurisdiction" subtitle="Your authenticated account details and approved department scope." />
      <AccountSummaryCard roleTitle="Account Summary" badgeText="Authorized Personnel" />
      <ResponsibilityList />
    </div>
  );
}
