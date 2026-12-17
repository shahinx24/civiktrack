"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { FilterBar } from "@/components/common/FilterBar";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { FormField, SelectInput, TextArea, TextInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import {
  getAdminDashboardStats,
  getAdminUserById,
  getAdminUsers,
  updateAdminUserBlacklist,
  updateAdminUserStatus,
} from "@/features/admin/services/adminService";
import { useAsyncData } from "@/hooks/useAsyncData";
import type {
  AdminAccountStatus,
  AdminUserDetailResponse,
  AdminUserItem,
  UserRole,
} from "@/types";
import { formatDate, getPopulatedName } from "@/utils/formatters";

export default function AdminUsersPage() {
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [statusFilter, setStatusFilter] = useState<AdminAccountStatus | "">("");
  const [blacklistFilter, setBlacklistFilter] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [mutatingId, setMutatingId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [blacklistUser, setBlacklistUser] = useState<AdminUserItem | null>(null);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [userDetail, setUserDetail] = useState<AdminUserDetailResponse | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const detailRequestId = useRef(0);

  const fetchStats = useCallback(async () => {
    const response = await getAdminDashboardStats();
    return response.data;
  }, []);
  const {
    data: stats,
    loading: statsLoading,
    error: statsError,
    refresh: refreshStats,
  } = useAsyncData(fetchStats, "Failed to load user statistics.");

  const fetchUsers = useCallback(
    () =>
      getAdminUsers({
        role: roleFilter,
        accountStatus: statusFilter,
        isBlacklisted:
          blacklistFilter === "" ? undefined : blacklistFilter === "true",
        q: search,
        page,
        limit: 10,
      }),
    [roleFilter, statusFilter, blacklistFilter, search, page]
  );
  const {
    data,
    loading,
    error,
    refresh,
    setLoading,
  } = useAsyncData(fetchUsers, "Failed to load the user directory.");

  const openUserDetails = async (id: string) => {
    const requestId = ++detailRequestId.current;
    setSelectedUserId(id);
    setUserDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const response = await getAdminUserById(id);
      if (detailRequestId.current === requestId) setUserDetail(response);
    } catch (err) {
      if (detailRequestId.current === requestId) {
        setDetailError(
          err instanceof Error ? err.message : "Failed to load user details."
        );
      }
    } finally {
      if (detailRequestId.current === requestId) setDetailLoading(false);
    }
  };

  const closeUserDetails = () => {
    detailRequestId.current += 1;
    setSelectedUserId("");
    setUserDetail(null);
    setDetailError("");
    setDetailLoading(false);
  };

  const refreshDirectory = async () => {
    await Promise.all([refresh(), refreshStats()]);
  };

  const runStatusUpdate = async (
    user: AdminUserItem,
    accountStatus: Exclude<AdminAccountStatus, "pending">
  ) => {
    if (
      !window.confirm(
        `Change ${user.name}'s account status to ${formatStatusLabel(accountStatus)}?`
      )
    ) {
      return;
    }
    setMutatingId(user._id);
    setActionError("");
    setSuccessMessage("");
    try {
      const response = await updateAdminUserStatus(user._id, accountStatus);
      setSuccessMessage(response.message);
      await refreshDirectory();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update account status."
      );
    } finally {
      setMutatingId("");
    }
  };

  const runBlacklistUpdate = async () => {
    if (!blacklistUser) return;
    const isBlacklisted = !blacklistUser.isBlacklisted;
    if (
      !isBlacklisted &&
      !window.confirm(`Remove ${blacklistUser.name} from the blacklist?`)
    ) {
      return;
    }
    if (isBlacklisted && !blacklistReason.trim()) {
      setActionError("Enter a reason before blacklisting this account.");
      return;
    }

    setMutatingId(blacklistUser._id);
    setActionError("");
    setSuccessMessage("");
    try {
      const response = await updateAdminUserBlacklist(
        blacklistUser._id,
        isBlacklisted,
        isBlacklisted ? blacklistReason.trim() : undefined
      );
      setSuccessMessage(response.message);
      setBlacklistUser(null);
      setBlacklistReason("");
      await refreshDirectory();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update the blacklist."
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

  const changeFilter = (update: () => void) => {
    setLoading(true);
    setPage(1);
    update();
  };

  const columns: DataTableColumn<AdminUserItem>[] = [
    {
      key: "user",
      header: "User",
      render: (user) => (
        <>
          <p className="ct-table__primary">{user.name}</p>
          <p className="ct-table__secondary">{user.email}</p>
          {user.phone && <p className="ct-table__secondary">{user.phone}</p>}
        </>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (user) => formatStatusLabel(user.role),
    },
    {
      key: "status",
      header: "Account status",
      render: (user) => (
        <div className="flex flex-col gap-2">
          <Badge variant={statusBadgeVariant(user.accountStatus)}>
            {formatStatusLabel(user.accountStatus)}
          </Badge>
          <SelectInput
            aria-label={`Change status for ${user.name}`}
            value={user.accountStatus === "pending" ? "pending" : user.accountStatus}
            disabled={mutatingId === user._id || user.accountStatus === "pending"}
            onChange={(event) => {
              const nextStatus = event.target.value;
              if (nextStatus !== "pending") {
                void runStatusUpdate(
                  user,
                  nextStatus as Exclude<AdminAccountStatus, "pending">
                );
              }
            }}
          >
            {user.accountStatus === "pending" && (
              <option value="pending" disabled>
                Pending approval
              </option>
            )}
            {user.accountStatus === "pending" ? (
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
      render: (user) => (
        <div className="flex flex-col items-start gap-1">
          <Badge variant={user.isBlacklisted ? "red" : "green"}>
            {user.isBlacklisted ? "Blacklisted" : "Clear"}
          </Badge>
          {user.isBlacklisted && user.blacklistReason && (
            <span className="ct-table__secondary">{user.blacklistReason}</span>
          )}
        </div>
      ),
    },
    {
      key: "created",
      header: "Registered",
      render: (user) => formatDate(user.createdAt),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (user) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="soft"
            size="sm"
            onClick={() => void openUserDetails(user._id)}
          >
            Details
          </Button>
          <Button
            variant={user.isBlacklisted ? "outline" : "danger"}
            size="sm"
            disabled={mutatingId === user._id}
            onClick={() => {
              setBlacklistReason("");
              setBlacklistUser(user);
            }}
          >
            {user.isBlacklisted ? "Unblacklist" : "Blacklist"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Platform Users"
        subtitle="Search accounts, review account activity, and manage access."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshDirectory()}
            disabled={loading || statsLoading}
          >
            ↻ Refresh
          </Button>
        }
      />

      {statsError && <ErrorAlert message={statsError} onRetry={refreshStats} />}
      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {actionError && <ErrorAlert message={actionError} />}
      {successMessage && <SuccessAlert message={successMessage} />}

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard label="Total Users" value={stats.users.total} sublabel="Non-deleted accounts" icon="♙" accent="blue" />
          <StatCard label="Residents" value={stats.users.residents} sublabel="Role: resident" icon="👤" accent="teal" />
          <StatCard label="Personnel" value={stats.users.authorizedPersons} sublabel="Role: authorized" icon="🛠️" accent="purple" />
          <StatCard label="MLAs" value={stats.users.authorizedOfficials} sublabel="Role: authorized_official" icon="🏛️" accent="amber" />
          <StatCard label="Blacklisted" value={stats.users.blacklisted} sublabel="Restricted access" icon="!" accent="red" />
        </div>
      )}

      <FilterBar>
        <form className="flex flex-wrap gap-2" onSubmit={submitSearch}>
          <TextInput
            aria-label="Search users"
            placeholder="Search name, email, or phone"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
        <SelectInput
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(event) =>
            changeFilter(() => setRoleFilter(event.target.value as UserRole | ""))
          }
        >
          <option value="">All roles</option>
          <option value="resident">Resident</option>
          <option value="authorized">Authorized personnel</option>
          <option value="authorized_official">Official (MLA)</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter users by status"
          value={statusFilter}
          onChange={(event) =>
            changeFilter(() =>
              setStatusFilter(event.target.value as AdminAccountStatus | "")
            )
          }
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
          <option value="suspended">Suspended</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter users by blacklist status"
          value={blacklistFilter}
          onChange={(event) =>
            changeFilter(() =>
              setBlacklistFilter(event.target.value as "" | "true" | "false")
            )
          }
        >
          <option value="">All blacklist states</option>
          <option value="true">Blacklisted</option>
          <option value="false">Not blacklisted</option>
        </SelectInput>
      </FilterBar>

      {loading ? (
        <LoadingState message="Loading platform user accounts..." />
      ) : !data?.data.length ? (
        <EmptyState
          title="No users found"
          description="No accounts match the selected search and filters."
        />
      ) : (
        <DataTable
          title={`${data.total} matching accounts`}
          columns={columns}
          rows={data.data}
          rowKey={(user) => user._id}
          pagination={{
            page,
            totalPages: data.totalPages,
            onPageChange: (nextPage) => {
              setLoading(true);
              setPage(nextPage);
            },
          }}
        />
      )}

      <Modal
        open={Boolean(blacklistUser)}
        onClose={() => setBlacklistUser(null)}
        title={blacklistUser?.isBlacklisted ? "Remove blacklist" : "Blacklist account"}
        subtitle={blacklistUser?.name}
      >
        {blacklistUser && (
          <div className="space-y-4 p-5">
            {blacklistUser.isBlacklisted ? (
              <p className="text-sm text-slate-600">
                This removes the blacklist restriction. Account status remains unchanged.
              </p>
            ) : (
              <FormField
                label="Reason"
                htmlFor="blacklist-reason"
                required
                hint="The reason is recorded in the audit history."
              >
                <TextArea
                  id="blacklist-reason"
                  value={blacklistReason}
                  maxLength={500}
                  rows={4}
                  onChange={(event) => setBlacklistReason(event.target.value)}
                  placeholder="Explain why this account is being blacklisted"
                />
              </FormField>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBlacklistUser(null)}>
                Cancel
              </Button>
              <Button
                variant={blacklistUser.isBlacklisted ? "primary" : "danger"}
                loading={mutatingId === blacklistUser._id}
                onClick={() => void runBlacklistUpdate()}
              >
                {blacklistUser.isBlacklisted ? "Remove blacklist" : "Blacklist account"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(selectedUserId)}
        onClose={closeUserDetails}
        title="User account details"
        size="lg"
      >
        {detailLoading ? (
          <div className="p-5">
            <LoadingState message="Loading user details..." />
          </div>
        ) : detailError ? (
          <div className="p-5">
            <ErrorAlert message={detailError} />
          </div>
        ) : userDetail ? (
          <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><span className="text-xs text-slate-500">Name</span><p className="font-semibold">{userDetail.data.name}</p></div>
              <div><span className="text-xs text-slate-500">Email</span><p className="font-semibold">{userDetail.data.email}</p></div>
              <div><span className="text-xs text-slate-500">Phone</span><p className="font-semibold">{userDetail.data.phone || "—"}</p></div>
              <div><span className="text-xs text-slate-500">Role</span><p className="font-semibold">{formatStatusLabel(userDetail.data.role)}</p></div>
              <div><span className="text-xs text-slate-500">Status</span><p className="font-semibold">{formatStatusLabel(userDetail.data.accountStatus)}</p></div>
              <div><span className="text-xs text-slate-500">Blacklist</span><p className="font-semibold">{userDetail.data.isBlacklisted ? userDetail.data.blacklistReason || "Blacklisted" : "No"}</p></div>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-[#173b57]">Recent audit history</h3>
              {userDetail.auditLogs.length ? (
                <ul className="space-y-3">
                  {userDetail.auditLogs.map((log) => (
                    <li key={log._id} className="border-l-2 border-slate-200 pl-3">
                      <p className="text-sm font-medium">{log.description}</p>
                      <p className="text-xs text-slate-500">
                        {getPopulatedName(log.performedBy)} · {formatDate(log.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No recorded account actions.</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
