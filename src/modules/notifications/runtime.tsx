import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { refreshSession, useAuthStore } from "@/modules/auth";
import { httpClient } from "@/services/http";
import { toast, useToastStore } from "@/shared/components/ui";
import { expiresSoon } from "@/shared/utils/jwt";
import { countKey, countQuery, current, scope } from "./data";
import { openPath } from "./materialDestination";
import { affectedQueries, type NotificationDto, type UnreadCountDto } from "./model";

const seen = new Set<string>();
let stopping = Promise.resolve();
export function NotificationRuntime() {
  const uid = useAuthStore((s) => s.user?.id);
  return uid ? <Session key={uid} uid={uid} /> : null;
}
function Session({ uid }: { uid: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const go = useRef(navigate);
  useEffect(() => {
    go.current = navigate;
  }, [navigate]);
  useQuery({ ...countQuery(uid), refetchInterval: 60000 });
  useEffect(() => {
    let disposed = false;
    let timer: number | undefined;
    let attempts = 0;
    const live = () => !disposed && current(uid);
    const refresh = () => {
      if (live()) void client.invalidateQueries({ queryKey: scope(uid) });
    };
    // Coalesce paired creation/count events. A pushed count supersedes the REST count.
    let syncTimer: number | undefined;
    let receivedCount = false;
    function scheduleSync(hasCount: boolean) {
      receivedCount ||= hasCount;
      window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        const skipCount = receivedCount;
        receivedCount = false;
        if (live())
          void client.invalidateQueries({
            queryKey: scope(uid),
            predicate: (q) => !skipCount || q.queryKey[2] !== "count",
          });
      }, 80);
    }
    const toastIds = new Set<number>();
    const connection = new HubConnectionBuilder()
      .withUrl(httpClient.getUri({ url: "/notification/hubs/notifications" }), {
        accessTokenFactory: async () => {
          let token = useAuthStore.getState().accessToken;
          if (!live() || !token) throw Error("Session ended");
          if (expiresSoon(token)) token = await refreshSession();
          if (!live() || !token) throw Error("Session ended");
          return token;
        },
      })
      .configureLogging(LogLevel.None)
      .withAutomaticReconnect()
      .build();
    connection.on("NotificationCreated", (n: NotificationDto) => {
      if (!live()) return;
      const key = uid + ":" + n.id;
      if (seen.has(key)) return;
      seen.add(key);
      scheduleSync(false);
      for (const queryKey of affectedQueries(n.type)) void client.invalidateQueries({ queryKey });
      toast.info(n.title, undefined, () => {
        const role = useAuthStore.getState().user?.role;
        if (live() && role) void openPath(n, role).then((path) => go.current(path));
      });
      const items = useToastStore.getState().items;
      for (const id of toastIds) if (!items.some((item) => item.id === id)) toastIds.delete(id);
      const latest = items.at(-1);
      if (latest) toastIds.add(latest.id);
    });
    connection.on("UnreadCountChanged", (value: UnreadCountDto) => {
      if (!live()) return;
      const queryKey = countKey(uid);
      void client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, value);
      scheduleSync(true);
    });
    connection.onreconnected(refresh);
    function retry() {
      if (live()) {
        window.clearTimeout(timer);
        timer = window.setTimeout(start, Math.min(30000, 1000 * 2 ** attempts++));
      }
    }
    async function start() {
      if (!live()) return;
      try {
        await connection.start();
        if (attempts) refresh();
        attempts = 0;
      } catch {
        retry();
      }
    }
    connection.onclose(retry);
    void stopping.then(start);
    return () => {
      disposed = true;
      window.clearTimeout(syncTimer);
      window.clearTimeout(timer);
      connection.off("NotificationCreated");
      connection.off("UnreadCountChanged");
      stopping = Promise.all([stopping, connection.stop()])
        .then(() => undefined)
        .catch(() => undefined);
      for (const id of toastIds) useToastStore.getState().dismiss(id);
    };
  }, [client, uid]);
  return null;
}
