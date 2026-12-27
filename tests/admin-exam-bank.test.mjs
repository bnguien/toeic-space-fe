import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const id = "11111111-1111-4111-8111-111111111111";

test("question editor honours ETS answer counts, group requirements and numbering", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  const client = new QueryClient();
  try {
    const { QuestionFormModal } = await server.ssrLoadModule(
      "/src/modules/admin/components/exam-bank/QuestionFormModal.tsx",
    );
    const ranges = [
      [1, 6],
      [7, 31],
      [32, 70],
      [71, 100],
      [101, 130],
      [131, 146],
      [147, 200],
    ];
    for (const [index, [min, max]] of ranges.entries()) {
      const initialPart = index + 1;
      const html = renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client },
          createElement(QuestionFormModal, {
            initialPart,
            initialTestId: id,
            onSaved() {},
            onClose() {},
          }),
        ),
      );
      assert.ok(html.includes(`Số câu (${min}–${max})`));
      assert.equal(html.includes('name="optionD"'), initialPart !== 2);
      assert.equal(html.includes("URL hình ảnh *"), initialPart === 1);
      const grouped = [3, 4, 6, 7].includes(initialPart);
      assert.equal(html.includes("Nhóm câu (Passage)"), grouped);
      assert.equal(/<button[^>]*type="submit"[^>]*disabled/.test(html), grouped);
    }
  } finally {
    client.clear();
    await server.close();
  }
});

test("bank edits keep version and translation, and status PATCH accepts the list DTO", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  try {
    const { examBankApi } = await server.ssrLoadModule("/src/modules/admin/api/exam-bank.api.ts");
    const { httpClient } = await server.ssrLoadModule("/src/services/http/index.ts");
    const fields = {
      part: "Part2",
      orderIndex: 0,
      difficultyLevel: "Easy",
      optionA: "One",
      optionB: "Two",
      optionC: "Three",
      optionD: null,
    };
    const input = {
      ...fields,
      correctAnswer: "B",
      transcript: "Two",
      transcriptTranslation: "Hai",
      preferAiExplanation: true,
    };
    const requests = [];
    httpClient.defaults.adapter = async (config) => {
      requests.push([config.method, config.url, JSON.parse(config.data)]);
      const common = { id, section: "Listening", status: "Active", version: 8 };
      const data =
        config.method === "put"
          ? { ...common, ...input, practiceSetIds: [id] }
          : { ...common, ...fields, status: "Archived" };
      return { config, data, status: 200, statusText: "OK", headers: {} };
    };
    const detail = await examBankApi.updateQuestion(id, input, 7);
    assert.equal(detail.version, 8);
    assert.equal(detail.transcriptTranslation, "Hai");
    assert.equal(detail.preferAiExplanation, true);
    assert.deepEqual(detail.practiceSetIds, [id]);
    assert.equal((await examBankApi.setQuestionStatus(id, "Archived")).status, "Archived");
    const path = `/assessment/api/v1/questions/${id}`;
    assert.deepEqual(requests, [
      ["put", path, { ...input, expectedVersion: 7 }],
      ["patch", `${path}/status`, { status: "Archived" }],
    ]);
  } finally {
    await server.close();
  }
});
