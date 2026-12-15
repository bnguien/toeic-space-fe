import { useMutation, useIsMutating, useQueryClient, queryOptions } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { httpClient } from "@/services/http";
import { useAuthStore } from "@/modules/auth";
import { toast } from "@/shared/components/ui";
import { readPage, type NotificationDto, type Page, type UnreadCountDto } from "./model";

const api = "/notification/api/v1/notifications";
export const scope = (uid: string) => ["notifications", uid] as const;
export const countKey = (uid: string) => [...scope(uid), "count"];
export const current = (uid: string) => useAuthStore.getState().user?.id === uid;
export function message(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : 0;
  if (status === 401) return "Phiên đăng nhập đã hết hạn.";
  if (status === 403) return "Bạn không có quyền xem thông báo này.";
  if (status === 404) return "Không tìm thấy thông báo.";
  return "Không thể cập nhật thông báo. Vui lòng thử lại.";
}
function get<T>(queryKey: readonly unknown[], url: string, params?: object) {
  return queryOptions({
    queryKey,
    queryFn: async ({ signal }) => (await httpClient.get<T>(url, { params, signal })).data,
    staleTime: 15000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}
export const countQuery = (uid: string) =>
  get<UnreadCountDto>(countKey(uid), api + "/unread-count");
export const detailQuery = (uid: string, id: string) =>
  get<NotificationDto>([...scope(uid), "detail", id], api + "/" + encodeURIComponent(id));
export const listQuery = (
  uid: string,
  pageIndex = 1,
  pageSize = 20,
  unread = false,
  type?: string,
) =>
  get<Page>([...scope(uid), "list", unread, pageIndex, pageSize, type], api, {
    pageIndex,
    pageSize,
    ...(unread ? { isRead: false } : {}),
    ...(type ? { type: type.slice(0, 80) } : {}),
  });
export function useRead(uid: string) {
  const client = useQueryClient();
  const key = scope(uid);
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const mutation = useMutation({
    mutationKey: key,
    mutationFn: async (id: string | null) => {
      if (!current(uid)) throw Error();
      await httpClient.patch<void>(
        api + (id ? "/" + encodeURIComponent(id) + "/read" : "/read-all"),
      );
    },
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: key });
      if (!current(uid)) return;
      const snapshot = client.getQueriesData<Page | NotificationDto | UnreadCountDto>({
        queryKey: key,
      });
      const now = new Date().toISOString();
      for (const [k, value] of snapshot) {
        if (!value) continue;
        if ("items" in value) client.setQueryData(k, readPage(value, id, Boolean(k[3]), now));
        else if ("count" in value) {
          client.setQueryData(k, { count: id ? Math.max(0, value.count - 1) : 0 });
        } else if (!value.isRead && (!id || value.id === id))
          client.setQueryData(k, { ...value, isRead: true, readAt: now });
      }
      return snapshot;
    },
    onError: (error, _id, snapshot) => {
      if (!current(uid)) return;
      for (const [k, data] of snapshot ?? []) client.setQueryData(k, data);
      toast.error(message(error));
    },
    onSettled: () => {
      if (current(uid)) return client.invalidateQueries({ queryKey: key });
    },
  });
  return {
    busy,
    mark: (id: string | null, done?: () => void) => {
      if (client.isMutating({ mutationKey: key })) return;
      mutation.mutate(id, {
        onSuccess: () => {
          if (current(uid)) done?.();
        },
      });
    },
  };
}
