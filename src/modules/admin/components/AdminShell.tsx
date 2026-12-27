import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { NotificationBell } from "@/modules/notifications";
import { httpClient } from "@/services/http";
import { useCurrentUser, useLogout, type UserRole } from "@/modules/auth";
import { AdminLayout } from "@/shared/layouts/AdminLayout";

import { AskAiButton, AssistantChatProvider, AssistantDock } from "../assistant";

const ROLE_LABELS: Record<UserRole, string> = {
  Admin: "Quản trị viên",
  Teacher: "Giáo viên",
  User: "Học viên",
};

/**
 * Admin layout bound to the signed-in account.
 */
export function AdminShell() {
  const user = useCurrentUser();
  const logout = useLogout();
  const client = useQueryClient();

  // Account and exam-bank mutations invalidate their own caches. Other admin writes
  // span multiple modules, including the notification bell in this layout.
  useEffect(() => {
    const id = httpClient.interceptors.response.use((response) => {
      const { method, url } = response.config;
      const service = url?.match(/^\/(classroom|content|payment|notification)\//)?.[1];
      if (service && method && /^(post|put|patch|delete)$/i.test(method)) {
        void client.invalidateQueries({ queryKey: ["admin", "audit-logs", service] });
      }
      return response;
    });
    return () => httpClient.interceptors.response.eject(id);
  }, [client]);

  // One conversation for the panel and the assistant page.
  return (
    <AssistantChatProvider>
      <AdminLayout
        account={
          user
            ? {
                name: user.fullName,
                email: user.email,
                roleLabel: ROLE_LABELS[user.role],
                avatarUrl: user.avatarUrl,
              }
            : undefined
        }
        onLogout={() => logout.mutate()}
        loggingOut={logout.isPending}
        headerActions={
          <>
            <AskAiButton />
            <NotificationBell />
          </>
        }
        overlay={<AssistantDock />}
      />
    </AssistantChatProvider>
  );
}
