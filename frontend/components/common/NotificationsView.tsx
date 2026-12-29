"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel, statusBadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SelectInput } from "@/components/ui/Input";
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  SuccessAlert,
} from "@/components/ui/StateBlocks";
import {
  getNotifications,
  getResidentIssue,
  getResidentIssueUpdates,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/features/resident/services/residentService";
import { useAsyncData } from "@/hooks/useAsyncData";
import { formatDateTime, formatResidentStatusLabel, getPopulatedName, getResidentStatusExplanation } from "@/utils/formatters";
import type { IssueUpdateItem, ResidentIssueResponse } from "@/types";

interface NotificationsViewProps {
  subtitle: string;
  groupIssues?: boolean;
}

export function NotificationsView({ subtitle, groupIssues = false }: NotificationsViewProps) {
  const [readFilter, setReadFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [mutatingId, setMutatingId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [expandedId, setExpandedId] = useState("");
  const [detail, setDetail] = useState<ResidentIssueResponse | null>(null);
  const [updates, setUpdates] = useState<IssueUpdateItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    const query = { isRead: readFilter === "" ? undefined : readFilter === "true", page: groupIssues ? 1 : page, limit: groupIssues ? 50 : 10 };
    const first = await getNotifications(query);
    if (!groupIssues || first.totalPages < 2) return first;
    const more = await Promise.all(Array.from({ length: first.totalPages - 1 }, (_, index) => getNotifications({ ...query, page: index + 2 })));
    return { ...first, data: [...first.data, ...more.flatMap((item) => item.data)], count: first.total };
  }, [readFilter, page, groupIssues]);
  const { data, loading, error, refresh, setLoading } = useAsyncData(
    fetchNotifications,
    "Failed to load notifications."
  );

  const updateNotification = async (id: string) => {
    setMutatingId(id);
    setActionError("");
    setSuccessMessage("");
    try {
      const response = await markNotificationRead(id);
      setSuccessMessage(response.message);
      await refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to mark notification as read."
      );
    } finally {
      setMutatingId("");
    }
  };

  const updateAllNotifications = async () => {
    setMutatingId("all");
    setActionError("");
    setSuccessMessage("");
    try {
      const response = await markAllNotificationsRead();
      setSuccessMessage(response.message);
      await refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to mark notifications as read."
      );
    } finally {
      setMutatingId("");
    }
  };

  const notifications = data?.data ?? [];
  const groups = groupIssues ? notifications.reduce((result, item) => {
    if (!item.issueId) return result;
    const id = typeof item.issueId === "string" ? item.issueId : item.issueId._id;
    const existing = result.find((group) => group.id === id);
    if (existing) existing.items.push(item);
    else result.push({ id, title: typeof item.issueId === "string" ? item.title : item.issueId.title, status: typeof item.issueId === "string" ? "submitted" : item.issueId.status, items: [item] });
    return result;
  }, [] as Array<{ id: string; title: string; status: string; items: typeof notifications }>) : [];

  const openIssue = async (id: string) => {
    if (expandedId === id) { setExpandedId(""); return; }
    setExpandedId(id); setDetail(null); setDetailLoading(true);
    try {
      const [report, history] = await Promise.all([getResidentIssue(id), getResidentIssueUpdates(id)]);
      setDetail(report); setUpdates(history.data);
    } catch (err) { setActionError(err instanceof Error ? err.message : "Could not load report details."); }
    finally { setDetailLoading(false); }
  };

  return (
    <div className="ct-workspace-section">
      <PageHeader
        title="Notifications"
        subtitle={subtitle}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={loading}
          >
            ↻ Refresh
          </Button>
        }
      />

      {error && <ErrorAlert message={error} onRetry={refresh} />}
      {actionError && <ErrorAlert message={actionError} />}
      {successMessage && <SuccessAlert message={successMessage} />}

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SelectInput
            aria-label="Filter notifications by read status"
            value={readFilter}
            onChange={(event) => {
              setLoading(true);
              setPage(1);
              setReadFilter(event.target.value as "" | "true" | "false");
            }}
          >
            <option value="">All notifications</option>
            <option value="false">Unread</option>
            <option value="true">Read</option>
          </SelectInput>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600">
              {data.unreadCount} unread
            </span>
            <Button
              size="sm"
              onClick={() => void updateAllNotifications()}
              disabled={loading || !data.unreadCount || mutatingId !== ""}
            >
              Mark all read
            </Button>
          </div>
        </div>
      )}

      {loading && !data ? (
        <LoadingState message="Loading notifications..." />
      ) : error && !data ? null : (groupIssues ? groups.length : notifications.length) === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. New account and issue updates will appear here."
        />
      ) : (
        <div className="space-y-3">
          {groupIssues ? groups.map((group) => {
            const latest = group.items[0];
            return <Card key={group.id} className="p-4 sm:p-5">
              <button className="w-full text-left" onClick={() => void openIssue(group.id)} aria-expanded={expandedId === group.id}>
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-[#173b57]">{group.title}</h2><Badge variant={statusBadgeVariant(group.status)}>{formatResidentStatusLabel(group.status)}</Badge></div>
                <p className="mt-2 text-sm text-slate-700">{latest.message}</p><p className="mt-2 text-xs text-slate-500">Latest update · {formatDateTime(latest.createdAt)} · {group.items.length} updates</p>
              </button>
              {expandedId === group.id && <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">{detailLoading ? <LoadingState message="Loading report details..." /> : detail && <>
                <div><h3 className="font-semibold text-[#173b57]">{detail.data.title}</h3><p className="mt-1 text-sm text-slate-700">{detail.data.description}</p><p className="mt-2 text-sm text-slate-600">{detail.data.address}, {getPopulatedName(detail.data.areaId)}, {getPopulatedName(detail.data.localBodyId)}</p><p className="text-sm text-slate-600">Reported {formatDateTime(detail.data.submittedAt)} · Department: {getPopulatedName(detail.data.departmentId)}</p><p className="mt-1 text-sm font-medium">Status: {formatResidentStatusLabel(detail.data.status)}</p><p className="text-sm text-slate-600">{getResidentStatusExplanation(detail.data.status)}</p>{detail.data.resolutionNote && <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Resolution: {detail.data.resolutionNote}</p>}</div>
                <section><h4 className="mb-2 font-semibold text-[#173b57]">Update history</h4>{updates.length ? <ol className="space-y-3">{updates.map((update) => <li key={update._id} className="border-l-2 border-slate-200 pl-3"><div className="flex flex-wrap items-center gap-2">{update.status && <Badge variant={statusBadgeVariant(update.status)}>{formatResidentStatusLabel(update.status)}</Badge>}<span className="text-xs text-slate-500">{formatDateTime(update.createdAt)}</span></div><p className="mt-1 text-sm">{update.description}</p>{update.notes && <p className="text-sm text-slate-600">{update.notes}</p>}</li>)}</ol> : <p className="text-sm text-slate-600">No updates yet.</p>}</section>
              </>}</div>}
            </Card>;
          }) : notifications.map((notification) => (
            <Card key={notification._id} className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#173b57]">
                      {notification.title}
                    </h2>
                    <Badge variant={notification.isRead ? "slate" : "blue"}>
                      {notification.isRead ? "Read" : "Unread"}
                    </Badge>
                    <Badge variant="teal">
                      {formatStatusLabel(notification.type)}
                    </Badge>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">
                    {notification.message}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {formatDateTime(notification.createdAt)}
                  </p>
                </div>
                {!notification.isRead && (
                  <Button
                    variant="soft"
                    size="sm"
                    disabled={mutatingId !== ""}
                    loading={mutatingId === notification._id}
                    onClick={() => void updateNotification(notification._id)}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            </Card>
          ))}
          {!groupIssues && data && data.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-sm text-slate-500">
                Page {page} of {data.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => Math.max(1, current - 1));
                  }}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.totalPages || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) =>
                      Math.min(data.totalPages, current + 1)
                    );
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
