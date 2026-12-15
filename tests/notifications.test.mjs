import test from "node:test";
import assert from "node:assert/strict";
import { act, createElement as h, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { affectedQueries, badge, destination } from "../src/modules/notifications/model.ts";

test("notification destinations are role scoped and cannot leave the app", () => {
  const item = { relatedEntityId: "123" };
  for (const [type, path] of Object.entries({
    ActiveAccountCreated: "/profile",
    ExamAttemptScored: "/practice/attempts/123/result",
    PaymentSucceeded: "/orders/123",
    CourseEnrolled: "/my-courses/123",
    ClassEnrolled: "/my-classes/123",
    ScheduleChanged: "/my-classes/123",
    MaterialPublished: null,
    unknown: null,
  })) {
    assert.equal(destination({ ...item, type }, "User"), path);
  }
  for (const navigationPath of [
    "https://example.org",
    "//example.org",
    "/admin/classes/list/1",
    "/my-classes/../login",
    "/orders/%2f",
    "/\\evil",
  ]) {
    assert.equal(destination({ navigationPath }, "User"), null);
  }
  assert.equal(
    destination({ navigationPath: "/my-courses/c/lessons/l" }, "User"),
    "/my-courses/c/lessons/l",
  );
  assert.equal(
    destination({ ...item, type: "ClassEnrolled" }, "Teacher"),
    "/teacher/classes?class=123",
  );
  assert.equal(destination({ ...item, type: "ClassEnrolled" }, "Admin"), "/admin/classes/list/123");
  assert.deepEqual([0, 1, 99, 100].map(badge), ["", "1", "99", "99+"]);
});

test("class notices open the matching section for each role, or a safe list", () => {
  const go = (type, role, relatedEntityId = "x1", navigationPath = null) =>
    destination({ type, relatedEntityId, navigationPath }, role);
  assert.equal(
    go("AssignmentFilesSubmitted", "Teacher"),
    "/teacher/classes?class=x1&view=assignments",
  );
  assert.equal(go("AssignmentPublished", "Admin"), "/admin/classes/list/x1?tab=assignments");
  assert.equal(go("GradePublished", "User"), "/my-classes/x1?tab=results");
  // The teacher's gradebook is a page of its own.
  assert.equal(go("GradePublished", "Teacher"), "/teacher/classes/x1/gradebook");
  assert.equal(go("AssignmentOverdue", "Teacher"), "/teacher/classes/x1/gradebook");
  assert.equal(go("SessionUpdated", "User"), "/my-classes/sessions/x1");
  assert.equal(go("SessionUpdated", "Teacher"), "/teacher/schedule?session=x1");
  assert.equal(go("AttendanceAbsent", "User"), "/my-classes?tab=attendance");
  // A withdrawn student and a removed teacher can no longer open the class.
  assert.equal(go("StudentWithdrawn", "User"), "/my-classes");
  assert.equal(go("TeacherUnassigned", "Teacher"), "/teacher/classes");
  // relatedEntityId is a post here, never a class.
  assert.equal(go("ClassPostCreated", "User"), "/my-classes");
  assert.equal(go("ClassPaused", "User", "../evil"), "/my-classes");
  const meeting = "/my-classes/c1?tab=learn&meetingId=m1";
  assert.equal(go("InstantMeetingStarted", "User", "m1", meeting), meeting);
  for (const path of [
    "https://evil.example/my-classes/c1?tab=learn",
    "//evil.example/my-classes/c1?tab=learn",
    "/my-classes/c1?next=https://evil.example",
    "/my-classes/c1?tab=learn%2f..",
    "/teacher/classes?class=c1&view=room",
    "/my-classes/../admin?tab=posts",
  ])
    assert.equal(go("InstantMeetingStarted", "User", "m1", path), "/my-classes");
});

test("a notice refreshes only the data it can change", () => {
  assert.deepEqual(affectedQueries("PaymentSucceeded"), []);
  assert.deepEqual(affectedQueries("InstantMeetingStarted"), [["instant-meeting"]]);
  assert.ok(affectedQueries("GradePublished").some((key) => key.join() === "student,results"));
  for (const type of ["SessionUpdated", "ClassPaused", "StudentEnrolled", "AttendanceAdjusted"])
    assert.ok(affectedQueries(type).some((key) => key.join() === "teacher,space"));
});

test("shared bell and center synchronize REST, hub events and reads under StrictMode", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  const { window } = dom;
  const { document } = window;
  Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const handlers = {};
  let starts = 0,
    stops = 0,
    count = 1,
    fail = false;
  const toasts = [],
    calls = [];
  const items = [
    {
      id: "a",
      title: "Tin mới",
      body: "Nội dung",
      type: "unknown",
      createdAt: new Date().toISOString(),
      isRead: false,
    },
  ];
  const user = { id: "u", role: "User" };
  const state = { user, accessToken: "test" };
  const store = Object.assign((fn) => fn(state), { getState: () => state });
  class Builder {
    withUrl(url, options) {
      this.options = options;
      return this;
    }
    configureLogging() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    build() {
      return this;
    }
    on(k, fn) {
      handlers[k] = fn;
    }
    off(k) {
      delete handlers[k];
    }
    onreconnected(fn) {
      handlers.reconnect = fn;
    }
    onclose() {}
    async start() {
      assert.equal(await this.options.accessTokenFactory(), "test");
      starts++;
      if (starts === 1) throw Error("Initial connection failed");
    }
    async stop() {
      stops++;
    }
  }
  const httpClient = {
    getUri: ({ url }) => url,
    async get(url, { params }) {
      calls.push(params);
      if (url.endsWith("unread-count")) return { data: { count } };
      const rows = items.filter((n) => params.isRead !== false || !n.isRead);
      return {
        data: {
          items: rows.slice(
            (params.pageIndex - 1) * params.pageSize,
            params.pageIndex * params.pageSize,
          ),
          pageSize: params.pageSize,
          pageIndex: params.pageIndex,
          totalPages: Math.ceil(rows.length / params.pageSize),
          totalCount: rows.length,
          hasNextPage: rows.length > params.pageIndex * params.pageSize,
        },
      };
    },
    async patch(url, ...args) {
      assert.equal(args.length, 0);
      if (fail) throw Error("offline");
      for (const n of items)
        if (url.endsWith("/read-all") || url.endsWith("/" + n.id + "/read")) n.isRead = true;
      count = items.filter((n) => !n.isRead).length;
      return { status: 204 };
    },
  };
  const mocks = {
    "@/modules/auth": "export const useAuthStore=m.store,useCurrentUser=()=>m.state.user",
    "@/services/http": "export const httpClient=m.httpClient",
    "@microsoft/signalr": "export const HubConnectionBuilder=m.Builder,LogLevel={None:0}",
    "@/shared/components/ui":
      "export const toast={info:t=>m.toasts.push(t),error:()=>{}},useToastStore={getState:()=>({items:[]})}",
  };
  globalThis.notificationMocks = { store, state, httpClient, Builder, toasts };
  const server = await createServer({
    configFile: false,
    // Only the plain helper is real; every other "@/" module here is mocked below.
    resolve: {
      alias: { "@/shared/utils": new URL("../src/shared/utils", import.meta.url).pathname },
    },
    envDir: false,
    ssr: { noExternal: ["@microsoft/signalr"] },
    esbuild: { jsx: "automatic" },
    plugins: [
      {
        name: "mock-notifications",
        enforce: "pre",
        resolveId(id) {
          if (Object.hasOwn(mocks, id)) return "\0" + id;
        },
        load(id) {
          if (id.startsWith("\0") && mocks[id.slice(1)])
            return "const m=globalThis.notificationMocks;" + mocks[id.slice(1)];
        },
      },
    ],
    server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  const client = new QueryClient();
  const root = createRoot(document.querySelector("#root"));
  const wait = async (ms = 35) =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  const click = async (el) => {
    await act(async () => el.click());
    await wait();
  };
  const find = (text) =>
    [...document.querySelectorAll("button")].find((b) => b.textContent === text);
  try {
    const { NotificationRuntime, NotificationCenter, NotificationBell } =
      await server.ssrLoadModule("/src/modules/notifications/index.ts");
    const render = () =>
      act(async () =>
        root.render(
          h(
            StrictMode,
            null,
            h(
              QueryClientProvider,
              { client },
              h(
                MemoryRouter,
                null,
                h(NotificationRuntime),
                h(NotificationBell),
                h(NotificationCenter),
              ),
            ),
          ),
        ),
      );
    await render();
    await wait();
    assert.equal(starts, 1);
    assert.equal(document.querySelector("[aria-expanded]").textContent, "1");
    await click(document.querySelector("[aria-expanded]"));
    assert.ok(calls.some((p) => p?.pageSize === 10 && !("isRead" in p)));
    assert.ok(calls.some((p) => p?.pageSize === 20));
    await act(async () =>
      document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    );
    assert.equal(document.querySelector("[aria-expanded]").ariaExpanded, "false");
    await click(find("Chưa đọc"));
    assert.ok(calls.some((p) => p?.isRead === false));
    // REST remains available before the first retry succeeds.
    await wait(1100);
    assert.equal(starts, 2);
    const n = { ...items[0], id: "b", title: "Tin thứ hai" };
    items.unshift(n);
    count = 2;
    await act(async () => {
      handlers.NotificationCreated(n);
      handlers.NotificationCreated(n);
      handlers.UnreadCountChanged({ count });
    });
    await wait(150);
    assert.deepEqual(toasts, [n.title]);
    assert.match(document.body.textContent, /Tin thứ hai/);
    assert.equal(document.querySelector("[aria-expanded]").textContent, "2");
    fail = true;
    await click(document.querySelector('[aria-label="Đánh dấu đã đọc"]'));
    assert.match(document.body.textContent, /Tin thứ hai/);
    fail = false;
    await click(document.querySelector('[aria-label="Đánh dấu đã đọc"]'));
    assert.doesNotMatch(document.body.textContent, /Tin thứ hai/);
    await click(find("Đánh dấu tất cả đã đọc"));
    assert.equal(document.querySelector("[aria-expanded]").textContent, "");
    items.push(
      ...Array.from({ length: 123 }, (_, i) => ({
        ...n,
        id: String(i),
        title: "Thông báo " + i,
        isRead: false,
      })),
    );
    count = 123;
    await act(async () => handlers.reconnect());
    await wait();
    assert.equal(document.querySelector("[aria-expanded]").textContent, "99+");
    await click(document.querySelector('[aria-label="Trang sau"]'));
    assert.ok(calls.some((p) => p?.pageIndex === 2 && p?.pageSize === 20 && p?.isRead === false));
    assert.match(document.body.textContent, /Thông báo 20/);
    await click(document.querySelector("[aria-expanded]"));
    await act(async () =>
      document.body.dispatchEvent(new window.Event("pointerdown", { bubbles: true })),
    );
    assert.equal(document.querySelector("[aria-expanded]").ariaExpanded, "false");
    await click(document.querySelector("[aria-expanded]"));
    await click(
      [...document.querySelectorAll("button")].find(
        (b) => b.querySelector("strong")?.textContent === "Thông báo 0",
      ),
    );
    assert.equal(items.find((item) => item.id === "0").isRead, true);
    assert.equal(document.querySelector("[aria-expanded]").ariaExpanded, "false");
    state.user = { id: "teacher", role: "Teacher" };
    items.length = 0;
    count = 0;
    await render();
    await wait();
    await click(document.querySelector("[aria-expanded]"));
    assert.equal(document.querySelector("a").getAttribute("href"), "/teacher/notifications");
    state.user = { id: "other", role: "Admin" };
    items.length = 0;
    count = 0;
    await render();
    await wait();
    assert.doesNotMatch(document.body.textContent, /Tin mới|Tin thứ hai/);
    await click(document.querySelector("[aria-expanded]"));
    assert.equal(document.querySelector("a").getAttribute("href"), "/admin/system/notifications");
    state.user = null;
    await render();
    assert.equal(handlers.NotificationCreated, undefined);
    assert.ok(stops >= starts);
  } finally {
    await act(async () => root.unmount());
    client.clear();
    await server.close();
    dom.window.close();
    delete globalThis.notificationMocks;
  }
});
