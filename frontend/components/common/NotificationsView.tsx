"use client";

import "@/styles/pages/workspace.css";
import { useCallback, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge, formatStatusLabel } from "@/components/ui/Badge";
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
  markAllNotificationsRead,
  markNotificationRead,
} from "@/features/resident/services/residentService";
import { useAsyncData } from "@/hooks/useAsyncData";
import { formatDateTime } from "@/utils/formatters";

interface NotificationsViewProps {
  subtitle: string;
}

export function NotificationsView({ subtitle }: NotificationsViewProps) {
  const [readFilter, setReadFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [mutatingId, setMutatingId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const fetchNotifications = useCallback(
    () =>
      getNotifications({
        isRead: readFilter === "" ? undefined : readFilter === "true",
        page,
        limit: 10,
      }),
    [readFilter, page]
  );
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
      ) : error && !data ? null : notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. New account and issue updates will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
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
          {data && data.totalPages > 1 && (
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
