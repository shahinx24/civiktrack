"use client";

import { NotificationsView } from "@/components/common/NotificationsView";

export default function AuthorizedNotificationsPage() {
  return (
    <NotificationsView
      subtitle="Alerts for newly routed complaints, deadline warnings, and responsibility updates."
    />
  );
}
