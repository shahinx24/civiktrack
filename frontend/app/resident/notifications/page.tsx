import { NotificationsView } from "@/components/common/NotificationsView";

export const instant = false;

export default function ResidentNotificationsPage() {
  return (
    <NotificationsView
      groupIssues
      subtitle="Updates when your reported issues are routed, updated, resolved, or expired."
    />
  );
}
