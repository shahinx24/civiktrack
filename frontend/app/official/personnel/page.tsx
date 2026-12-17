"use client";

import "@/styles/pages/workspace.css";
import { useEffect, useState } from "react";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import {
  Badge,
  formatStatusLabel,
  statusBadgeVariant,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { SelectInput } from "@/components/ui/Input";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
} from "@/components/ui/StateBlocks";
import { getOfficialPersonnel } from "@/features/official/services/officialService";
import type {
  JurisdictionLevel,
  OfficialPersonnelItem,
  OfficialPersonnelListResponse,
} from "@/types";
import { getPopulatedName } from "@/utils/formatters";

interface PersonnelRow {
  person: OfficialPersonnelItem;
  responsibility: OfficialPersonnelItem["responsibilities"][number];
}

export default function OfficialPersonnelPage() {
  const [departmentId, setDepartmentId] = useState("");
  const [accountStatus, setAccountStatus] = useState("");
  const [responsibilityStatus, setResponsibilityStatus] = useState("active");
  const [jurisdictionLevel, setJurisdictionLevel] = useState<
    JurisdictionLevel | ""
  >("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState<OfficialPersonnelListResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getOfficialPersonnel({
      departmentId,
      accountStatus,
      responsibilityStatus,
      jurisdictionLevel,
      page,
      limit: 10,
    })
      .then((response) => {
        if (active) setResult(response);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Failed to load constituency personnel."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    departmentId,
    accountStatus,
    responsibilityStatus,
    jurisdictionLevel,
    page,
    refreshKey,
  ]);

  const rows: PersonnelRow[] = (result?.data || []).flatMap((person) =>
    person.responsibilities.map((responsibility) => ({
      person,
      responsibility,
    }))
  );

  const columns: DataTableColumn<PersonnelRow>[] = [
    {
      key: "person",
      header: "Personnel",
      render: ({ person }) => (
        <>
          <p className="ct-table__primary">{person.name}</p>
          <p className="ct-table__secondary">
            {person.email}
            {person.phone ? ` · ${person.phone}` : ""}
          </p>
        </>
      ),
    },
    {
      key: "designation",
      header: "Designation",
      render: ({ person }) => person.officialDetails?.designation || "—",
    },
    {
      key: "department",
      header: "Department",
      render: ({ responsibility }) =>
        getPopulatedName(responsibility.departmentId),
    },
    {
      key: "jurisdiction",
      header: "Jurisdiction",
      render: ({ responsibility }) =>
        formatStatusLabel(responsibility.jurisdictionLevel),
    },
    {
      key: "localBody",
      header: "Local Body / Constituency",
      render: ({ responsibility }) =>
        [
          responsibility.localBodyId
            ? getPopulatedName(responsibility.localBodyId)
            : null,
          getPopulatedName(responsibility.constituencyId),
        ]
          .filter(Boolean)
          .join(" · "),
    },
    {
      key: "accountStatus",
      header: "Account Status",
      render: ({ person }) => (
        <Badge variant={statusBadgeVariant(person.accountStatus)}>
          {formatStatusLabel(person.accountStatus)}
        </Badge>
      ),
    },
    {
      key: "responsibilityStatus",
      header: "Responsibility",
      render: ({ responsibility }) => (
        <Badge variant={statusBadgeVariant(responsibility.status)}>
          {formatStatusLabel(responsibility.status)}
        </Badge>
      ),
    },
  ];

  const setFilter = (update: () => void) => {
    setLoading(true);
    setError("");
    update();
    setPage(1);
  };

  const refresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((key) => key + 1);
  };

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Constituency Personnel"
        subtitle="View department personnel and their active responsibilities in your constituency."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={loading}
          >
            Refresh
          </Button>
        }
      />

      <FilterBar>
        <SelectInput
          aria-label="Filter personnel by department"
          value={departmentId}
          onChange={(event) =>
            setFilter(() => setDepartmentId(event.target.value))
          }
        >
          <option value="">All departments</option>
          {(result?.filters.departments || []).map((department) => (
            <option key={department._id} value={department._id}>
              {department.name}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          aria-label="Filter personnel by account status"
          value={accountStatus}
          onChange={(event) =>
            setFilter(() => setAccountStatus(event.target.value))
          }
        >
          <option value="">All account statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="blocked">Blocked</option>
          <option value="suspended">Suspended</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter by responsibility status"
          value={responsibilityStatus}
          onChange={(event) =>
            setFilter(() => setResponsibilityStatus(event.target.value))
          }
        >
          <option value="active">Active responsibilities</option>
          <option value="inactive">Inactive responsibilities</option>
          <option value="suspended">Suspended responsibilities</option>
          <option value="expired">Expired responsibilities</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter by jurisdiction"
          value={jurisdictionLevel}
          onChange={(event) =>
            setFilter(
              () =>
                setJurisdictionLevel(
                  event.target.value as JurisdictionLevel | ""
                )
            )
          }
        >
          <option value="">All jurisdiction levels</option>
          <option value="ward">Ward</option>
          <option value="local_body">Local body</option>
          <option value="constituency">Constituency</option>
        </SelectInput>
      </FilterBar>

      {error && (
        <ErrorAlert
          message={error}
          onRetry={refresh}
        />
      )}
      {loading ? (
        <LoadingState message="Loading constituency personnel..." />
      ) : error ? null : rows.length === 0 ? (
        <EmptyState
          title="No personnel found"
          description="No personnel responsibilities match the selected filters."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={({ person, responsibility }) =>
            `${person._id}-${responsibility._id}`
          }
          pagination={{
            page,
            totalPages: Math.max(1, result?.totalPages || 1),
            onPageChange: (nextPage) => {
              setLoading(true);
              setError("");
              setPage(nextPage);
            },
          }}
        />
      )}
    </div>
  );
}
