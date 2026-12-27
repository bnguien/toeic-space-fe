import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

const assignment = {
  id: "a1",
  classId: "c1",
  title: "Bài tập tuần 1",
  instructions: null,
  kind: "Test",
  sourceId: "t1",
  sourceTitle: "ETS Test 1",
  questionCount: 200,
  durationMinutes: 120,
  availableFrom: "2026-12-05T00:00:00Z",
  dueAt: "2026-12-08T00:00:00Z",
  closeAt: null,
  maxAttempts: null,
  maxScore: null,
  hasSubmitted: false,
  availability: "Open",
  isOpen: true,
};
test("assignment notices open the class assignments tab for students", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } });
  try {
    const { destination: open } = await server.ssrLoadModule("/src/modules/notifications/model.ts");
    const destination = (type, navigationPath, role, relatedEntityId) =>
      open({ type, navigationPath, relatedEntityId }, role);
    assert.equal(
      destination("AssignmentPublished", null, "User", "c1"),
      "/my-classes/c1?tab=assignments",
    );
    assert.equal(
      destination("AssignmentPublished", null, "Teacher", "c1"),
      "/teacher/classes?class=c1&view=assignments",
    );
    assert.equal(
      destination("AssignmentFilesSubmitted", null, "Teacher", "c1"),
      "/teacher/classes?class=c1&view=assignments",
    );
    assert.equal(
      destination("GradePublished", `/my-classes/c1?assignmentId=${"a".repeat(36)}`, "User", "c1"),
      `/my-classes/c1?assignmentId=${"a".repeat(36)}`,
    );
    assert.equal(
      destination("GradePublished", "https://evil.example/my-classes/c1", "User", "c1"),
      "/my-classes/c1?tab=results",
    );
    assert.equal(
      destination("AssignmentFeedbackPublished", null, "User", "c1"),
      "/my-classes/c1?tab=results",
    );
  } finally {
    await server.close();
  }
});

test("the edit body preserves omitted fields and files are validated before upload", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } });
  try {
    const { buildAssignmentPayload, validateAssignmentFile } = await server.ssrLoadModule(
      "/src/modules/assignments/utils/assignment.utils.ts",
    );
    const file = {
      ...assignment,
      kind: "FileAssignment",
      sourceId: null,
      questionCount: 0,
      durationMinutes: 0,
      maxScore: 80,
      availability: "Open",
    };

    const closeAt = "2026-12-09T00:00:00Z";
    const existing = { ...file, closeAt, maxAttempts: 3 };
    const unchanged = buildAssignmentPayload({
      kind: "FileAssignment",
      title: "Bài nộp",
      instructions: "",
      availableFrom: file.availableFrom,
      dueAt: file.dueAt,
      maxAttempts: 3,
      closeAt,
      maxScore: 80,
      existing,
    });
    assert.equal("maxAttempts" in unchanged, false);
    assert.equal("closeAt" in unchanged, false);
    assert.equal("sourceId" in unchanged, false);
    assert.equal(unchanged.maxScore, 80);

    const cleared = buildAssignmentPayload({
      kind: "FileAssignment",
      title: "Bài nộp",
      instructions: "",
      availableFrom: file.availableFrom,
      dueAt: file.dueAt,
      maxAttempts: null,
      closeAt: null,
      maxScore: 80,
      existing,
    });
    assert.equal(cleared.maxAttempts, null);
    assert.equal(cleared.closeAt, null);
    assert.equal(validateAssignmentFile({ name: "bai.pdf", size: 100 }), null);
    assert.match(validateAssignmentFile({ name: "bai.exe", size: 100 }), /Chỉ nhận/);
    assert.equal(validateAssignmentFile({ name: "bai.pdf", size: 524_288_000 }), null);
    assert.match(validateAssignmentFile({ name: "bai.pdf", size: 524_288_001 }), /500 MB/);
  } finally {
    await server.close();
  }
});
