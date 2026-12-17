"use client";

import "@/styles/pages/workspace.css";
import "@/styles/components/button.css";
import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { SelectInput, TextInput } from "@/components/ui/Input";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import {
  getAdminDashboardStats,
  getAdminUsers,
  updateAdminUserStatus,
} from "@/features/admin/services/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { AdminAccountStatus, AdminUserItem } from "@/types";
import { formatDate } from "@/utils/formatters";

export default function AdminOfficialsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [mutatingId, setMutatingId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const fetchOfficials = useCallback(async () => {
    const [statsResponse, usersResponse] = await Promise.all([
      getAdminDashboardStats(),
      getAdminUsers({
        role: "authorized_official",
        q: search,
        page,
        limit: 10,
      }),
    ]);
    return {
      stats: statsResponse.data,
      officials: usersResponse,
    };
  }, [search, page]);

  const { data, loading, error, refresh, setLoading } = useAsyncData(
    fetchOfficials,
    "Failed to load authorized official accounts."
  );

  const updateStatus = async (
    official: AdminUserItem,
    status: Exclude<AdminAccountStatus, "pending">
  ) => {
    if (
      !window.confirm(
        `Change ${official.name}'s account status to ${formatStatusLabel(status)}?`
      )
    ) {
      return;
    }
    setMutatingId(official._id);
    setActionError("");
    setSuccessMessage("");
    try {
      const response = await updateAdminUserStatus(official._id, status);
      setSuccessMessage(response.message);
      await refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update official status."
      );
    } finally {
      setMutatingId("");
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const officials = data?.officials.data ?? [];
  const columns: DataTableColumn<AdminUserItem>[] = [
    {
      key: "official",
      header: "Authorized Official",
      render: (official) => (
        <>
          <p className="ct-table__primary">{official.name}</p>
          <p className="ct-table__secondary">{official.email}</p>
        </>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      render: (official) => official.phone || "—",
    },
    {
      key: "designation",
      header: "Designation",
      render: (official) => official.officialDetails?.designation || "—",
    },
    {
      key: "status",
      header: "Account status",
      render: (official) => (
        <div className="flex flex-col gap-2">
          <Badge variant={statusBadgeVariant(official.accountStatus)}>
            {formatStatusLabel(official.accountStatus)}
          </Badge>
          <SelectInput
            aria-label={`Change status for ${official.name}`}
            value={official.accountStatus}
            disabled={
              mutatingId === official._id || official.accountStatus === "pending"
            }
            onChange={(event) => {
              const status = event.target.value;
              if (status !== "pending") {
                void updateStatus(
                  official,
                  status as Exclude<AdminAccountStatus, "pending">
                );
              }
            }}
          >
            {official.accountStatus === "pending" && (
              <option value="pending" disabled>
                Pending approval
              </option>
            )}
            {official.accountStatus === "pending" ? (
              <option value="pending" disabled>
                Pending approval
              </option>
            ) : (
              <>
                <option value="active">Active</option>
                <option value="blocked">Blocked</option>
                <option value="suspended">Suspended</option>
              </>
            )}
          </SelectInput>
        </div>
      ),
    },
    {
      key: "blacklist",
      header: "Blacklist",
      render: (official) => (
        <Badge variant={official.isBlacklisted ? "red" : "green"}>
          {official.isBlacklisted ? "Blacklisted" : "Clear"}
        </Badge>
      ),
    },
    {
      key: "created",
      header: "Registered",
      render: (official) => formatDate(official.createdAt),
    },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Manage Authorized Officials (MLAs)"
        subtitle="Manage active User accounts directly; pending registrations remain in Official Requests."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              disabled={loading}
            >
              ↻ Refresh
            </Button>
            <Link
              href="/admin/requests"
              className="ct-btn ct-btn--primary ct-btn--sm"
            >
              Official Requests →
            </Link>
          </>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {actionError && <ErrorAlert message={actionError} />}
      {successMessage && <SuccessAlert message={successMessage} />}

      {data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="MLA Accounts"
            value={data.stats.users.authorizedOfficials}
            sublabel="Non-deleted authorized officials"
            icon="🏛️"
            accent="teal"
          />
          <StatCard
            label="Authorized Personnel"
            value={data.stats.users.authorizedPersons}
            sublabel="Role: authorized"
            icon="🛠️"
            accent="blue"
          />
          <StatCard
            label="Pending Official Requests"
            value={data.stats.officialRequests.pending}
            sublabel="All official request types"
            icon="◷"
            accent="amber"
          />
        </div>
      )}

      <FilterBar>
        <form className="flex flex-wrap gap-2" onSubmit={submitSearch}>
          <TextInput
            aria-label="Search authorized officials"
            placeholder="Search name or email"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </FilterBar>

      {loading ? (
        <LoadingState message="Loading authorized official accounts..." />
      ) : officials.length === 0 ? (
        <EmptyState
          title="No authorized official accounts found"
          description="Approved MLA accounts will appear here. Review unapproved registrations in Official Requests."
        />
      ) : (
        <DataTable
          title={`${data?.officials.total ?? 0} authorized official accounts`}
          columns={columns}
          rows={officials}
          rowKey={(official) => official._id}
          pagination={{
            page,
            totalPages: data?.officials.totalPages ?? 1,
            onPageChange: (nextPage) => {
              setLoading(true);
              setPage(nextPage);
            },
          }}
        />
      )}
    </div>
  );
}
