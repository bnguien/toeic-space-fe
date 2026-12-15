/* global document */
import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { createServer } from "vite";

const classId = "11111111-1111-4111-8111-111111111111";
const testId = "22222222-2222-4222-8222-222222222222";
const attemptId = "33333333-3333-4333-8333-333333333333";

test("assigned work starts through the assignment endpoint and keeps its class context", async () => {
  const dom = new JSDOM('<div id="root"></div>', {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  for (const name of [
    "window",
    "document",
    "navigator",
    "localStorage",
    "HTMLElement",
    "HTMLDialogElement",
    "MutationObserver",
    "Event",
    "Node",
    "getComputedStyle",
  ])
    Object.defineProperty(globalThis, name, { configurable: true, value: window[name] });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const server = await createServer({
    cacheDir: "node_modules/.vite-student-workspace-tests",
    server: { middlewareMode: true, ws: false, watch: null },
    appType: "custom",
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(document.getElementById("root"));
  try {
    const load = (path) => server.ssrLoadModule(path);
    const { StudentClassesPage } = await load("/src/modules/student/pages/StudentClassesPage.tsx");
    const { studentClassesApi } = await load("/src/modules/student/api/student-classes.api.ts");
    const { studentResultsApi } = await load("/src/modules/student/api/student-results.api.ts");
    const { myAssignmentsApi } = await load("/src/modules/assignments/index.ts");
    const classroom = {
      id: classId,
      code: "TOEIC-650",
      name: "TOEIC 650+",
      description: null,
      status: "Active",
      startDate: null,
      endDate: null,
      teacherId: null,
      teacherName: "Cô Lan",
    };
    const assignment = {
      id: "a1",
      classId,
      title: "Đề thi thử tuần 2",
      instructions: null,
      kind: "Test",
      sourceId: testId,
      sourceTitle: "ETS 1",
      questionCount: 200,
      durationMinutes: 120,
      availableFrom: "2026-01-01T00:00:00Z",
      dueAt: null,
      closeAt: null,
      maxAttempts: 2,
      maxScore: null,
      hasSubmitted: false,
      availability: "Open",
      isOpen: true,
    };
    studentClassesApi.detail = async () => ({ class: classroom, instructorHistory: [] });
    myAssignmentsApi.list = async () => [
      assignment,
      { ...assignment, id: "a2", title: "Đề đã làm", sourceId: classId },
    ];
    studentResultsApi.getClassResults = async () => ({
      summary: {
        cells: [
          { assignmentId: "a1", status: "NotStarted", scorePercent: null },
          { assignmentId: "a2", status: "Pending", scorePercent: null },
        ],
      },
    });
    myAssignmentsApi.attachments = async () => [];
    myAssignmentsApi.feedback = async () => null;
    myAssignmentsApi.attemptStatus = async () => ({
      maxAttempts: 2,
      usedAttempts: 0,
      remainingAttempts: 2,
      activeAttemptId: null,
      canResume: false,
      canStart: true,
    });
    const started = [];
    myAssignmentsApi.startAttempt = async (...ids) => {
      started.push(ids);
      return attemptId;
    };

    let location;
    function Probe() {
      location = useLocation();
      return null;
    }
    const page = h(StudentClassesPage);
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { initialEntries: [`/my-classes/${classId}?tab=assignments&status=Active`] },
            h(Probe),
            h(
              Routes,
              null,
              h(Route, { path: "/my-classes/:id", element: page }),
              h(Route, { path: "/my-classes/:id/assignments/:assignmentId", element: page }),
              h(Route, { path: "*", element: null }),
            ),
          ),
        ),
      ),
    );
    const reach = async (check) => {
      for (let i = 0; i < 60 && !check(); i += 1)
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
        });
      assert.ok(check(), document.body.textContent);
    };
    const button = (text) =>
      [...document.querySelectorAll("button")].find((item) => item.textContent.includes(text));

    await reach(() => document.body.textContent.includes("Chờ công bố"));
    // The class's own section does not leak into the class list.
    assert.equal(
      [...document.querySelectorAll("a")]
        .find((item) => item.textContent.includes("Lớp học của tôi"))
        .getAttribute("href"),
      "/my-classes?status=Active&tab=classes",
    );
    await act(async () => button("Chưa nộp").click());
    assert.doesNotMatch(document.body.textContent, /Đề đã làm/);
    await act(async () => document.querySelector('a[aria-label^="Mở bài tập"]').click());
    assert.equal(location.pathname, `/my-classes/${classId}/assignments/a1`);
    await reach(() => button("Bắt đầu làm bài") && !button("Bắt đầu làm bài").disabled);
    await act(async () => button("Bắt đầu làm bài").click());
    await reach(() => location.pathname.startsWith("/practice"));
    assert.deepEqual(started, [[classId, "a1"]]);
    assert.equal(
      location.pathname + location.search,
      `/practice/tests/${testId}/exam?attemptId=${attemptId}`,
    );
    assert.deepEqual(location.state, { from: `/my-classes/${classId}/assignments/a1` });
  } finally {
    await act(async () => root.unmount());
    client.clear();
    await server.close();
    dom.window.close();
  }
});
