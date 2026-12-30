"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getNotifications, markNotificationRead } from "@/features/resident/services/residentService";
import { formatDateTime } from "@/utils/formatters";
import type { AppRole, NotificationItem } from "@/types";

interface NotificationBellProps {
  role: AppRole;
}

function getNotificationsPath(role: AppRole): string {
  if (role === "admin") return "/admin/notifications";
  if (role === "authorized_official") return "/official/notifications";
  if (role === "authorized") return "/authorized/notifications";
  return "/resident/notifications";
}

export function NotificationBell({ role }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const notificationsPath = getNotificationsPath(role);

  const refresh = useCallback(async () => {
    try {
      const response = await getNotifications({ page: 1, limit: 5 });
      setItems(response.data);
      setUnreadCount(response.unreadCount);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const update = () => void refresh();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("civictrack:notifications-updated", update);
    window.addEventListener("focus", update);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("mousedown", closeOnOutsideClick);
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.removeEventListener("civictrack:notifications-updated", update);
      window.removeEventListener("focus", update);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("mousedown", closeOnOutsideClick);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const markRead = async (notification: NotificationItem) => {
    if (notification.isRead) return;
    try {
      await markNotificationRead(notification._id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update notification.");
    }
  };

  return (
    <div className="ct-notification-menu" ref={rootRef}>
      <button
        type="button"
        className="ct-notification-menu__trigger"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {unreadCount > 0 && <span className="ct-notification-menu__count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>

      {open && (
        <section className="ct-notification-menu__panel" role="dialog" aria-label="Recent notifications">
          <div className="ct-notification-menu__header">
            <h2>Notifications</h2>
            {unreadCount > 0 && <span>{unreadCount} unread</span>}
          </div>
          {loading ? (
            <p className="ct-notification-menu__message">Loading notifications…</p>
          ) : error ? (
            <p className="ct-notification-menu__message" role="alert">{error}</p>
          ) : items.length === 0 ? (
            <p className="ct-notification-menu__message">You’re all caught up.</p>
          ) : (
            <ul className="ct-notification-menu__list">
              {items.map((item) => (
                <li key={item._id}>
                  <button
                    type="button"
                    className={`ct-notification-menu__item${item.isRead ? "" : " ct-notification-menu__item--unread"}`}
                    onClick={() => void markRead(item)}
                  >
                    <span className="ct-notification-menu__item-title">{item.title}</span>
                    <span className="ct-notification-menu__item-body">{item.message}</span>
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link className="ct-notification-menu__all" href={notificationsPath} onClick={() => setOpen(false)}>
            View All Notifications
          </Link>
        </section>
      )}
    </div>
  );
}
