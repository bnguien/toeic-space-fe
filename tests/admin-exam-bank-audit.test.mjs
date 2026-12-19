import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

test("bank history links, safe comparisons and legacy rows", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  try {
    const {
      bankAuditPath,
      changes,
      actionName,
      relatedBankHistory,
      auditTime,
      auditTargetName,
      bankContext,
      currentQuestionContext,
    } = await server.ssrLoadModule("/src/modules/admin/utils/audit.ts");
    const id = "11111111-1111-4111-8111-111111111111";
    assert.equal(bankAuditPath(), "/admin/system/audit-log?service=assessment");
    for (const type of ["ToeicTest", "ToeicQuestion", "ToeicPassage"]) {
      const path = bankAuditPath({ type, id });
      assert.equal(
        path,
        `/admin/system/audit-log?service=assessment&entityType=${type}&entityId=${id}`,
      );
    }
    assert.equal(actionName("DetachFromTest"), "Tách khỏi đề thi");
    assert.deepEqual(relatedBankHistory(JSON.stringify({ TestId: id }), '{"TestId":null}'), [
      { entityType: "ToeicTest", entityId: id, label: "Đề thi" },
    ]);
    const rows = changes(
      JSON.stringify({ TestId: id, Version: 3, Part: "Part3", Status: "Draft" }),
      JSON.stringify({
        TestId: id,
        Version: 4,
        Part: "Part3",
        Status: "Active",
        CorrectAnswer: "[changed]",
        AudioUrl: "private",
      }),
      true,
    );
    assert.deepEqual(
      rows.map(({ key }) => key),
      ["Version", "Status", "CorrectAnswer", "AudioUrl"],
    );
    assert.equal(rows[1].after, "Đang sử dụng");
    assert.equal(rows[2].after, "Đã thay đổi (ẩn nội dung)");
    assert.deepEqual(
      rows.map((row) => row.hidden),
      [false, false, true, true],
    );
    const [role] = changes('{"Role":"User"}', '{"Role":"Teacher"}');
    assert.equal(role.before, "Học viên");
    assert.equal(role.after, "Giáo viên");
    assert.equal(changes(null, '{"Role":"Admin"}')[0].after, "Quản trị viên");
    assert.equal(changes(null, '{"PhoneNumber":"[changed]"}')[0].hidden, true);
    assert.equal(auditTime("2026-12-19T14:46:28"), auditTime("2026-12-19T21:46:28+07:00"));
    assert.equal(
      auditTargetName({ entityType: "ToeicQuestion", entityName: "Part 3 · #35" }),
      "Câu hỏi · Part 3 · #35",
    );
    assert.equal(auditTargetName({ entityType: "ToeicQuestion" }), "Câu hỏi");
    assert.deepEqual(
      bankContext(
        '{"Version":1,"PreferAiExplanation":false}',
        '{"Version":2,"PreferAiExplanation":false}',
      ),
      [{ label: "Ưu tiên giải thích bằng AI", value: "Không" }],
    );
    assert.ok(!JSON.stringify(rows).includes("private"));
    const placement = { Part: "Part5", QuestionNumber: 101, TestId: id, Section: "Reading" };
    const before = JSON.stringify({ ...placement, Explanation: "Giải thích cũ" });
    const after = JSON.stringify({
      ...placement,
      QuestionPreview: "Is it open?",
      Explanation: "Mở cửa lúc 9 giờ.",
    });
    assert.deepEqual(changes(before, after, true), [
      {
        key: "Explanation",
        label: "Giải thích",
        hidden: false,
        before: "Giải thích cũ",
        after: "Mở cửa lúc 9 giờ.",
      },
    ]);
    assert.deepEqual(
      bankContext(before, after).map((item) => item.value),
      ["Is it open?", "Part 5", "101", "Đọc", id],
    );
    assert.equal(changes(null, '{"Explanation":"[changed]"}', true)[0].hidden, true);
    assert.equal(changes(null, '{"Explanation":"https://example.com"}', true)[0].hidden, true);
    assert.equal(changes(null, '{"CorrectAnswer":"A"}', true)[0].hidden, true);
    assert.equal(changes(null, '{"QuestionText":"What time?"}', true)[0].hidden, false);
    const current = currentQuestionContext({
      part: "Part2",
      questionPreview: "When does the store close?",
      version: 3,
      deleted: false,
    });
    assert.ok(current.some((row) => row.value === "Part 2"));
    assert.ok(current.some((row) => row.value === "Ngân hàng độc lập"));
    assert.equal(changes(null, '{"QuestionsRetained":2}', true)[0].after, "2");
    assert.equal(changes(null, '{"Status":"Active"}')[0].after, "Đang hoạt động");
    assert.deepEqual(changes(null, '{"DeletedAt":null}', true), []);
  } finally {
    await server.close();
  }
});
