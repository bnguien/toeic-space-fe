import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement as h } from "react";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

const ID = "1f0c8a52-6d2b-4a75-9c1e-0a1b2c3d4e5f";
const card = (previewToken, title, extra = {}) =>
  `[[action:${JSON.stringify({
    previewToken,
    action: "class.activate",
    tier: 2,
    title,
    summary: `${title} Lớp A1`,
    changes: [{ entity: "Lớp A1", field: "Trạng thái", before: "Bản nháp", after: "Đang mở" }],
    affected: 1,
    reversible: true,
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    ...extra,
  })}]]`;

const ANSWERS = {
  "khai giảng lớp A1": `Dạ em soạn xong rồi ạ.\n${card("tok-1", "Khai giảng lớp")}`,
  "tạm dừng lớp A1": `Dạ em soạn xong rồi ạ.\n${card("tok-stale", "Tạm dừng lớp")}`,
  "dời buổi học": `Dạ có 2 mục khớp ạ.\n- Dời buổi Buổi 1 (mã ${ID})\n- Dời buổi Buổi 2 (mã ${ID.replace("1f", "2f")})`,
};

test("admin chat: confirm, see the result, undo; stale previews and choices", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  const { window } = dom;
  for (const name of ["window", "document", "navigator", "HTMLElement", "Event", "KeyboardEvent"])
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: name === "window" ? window : window[name],
    });
  window.HTMLElement.prototype.scrollIntoView = () => {};
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;

  const server = await createServer({
    cacheDir: "node_modules/.vite-admin-assistant-dom",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: "custom",
  });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(window.document.getElementById("root"));
  const button = (label) =>
    [...window.document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === label || b.getAttribute("aria-label") === label,
    );
  const body = () => window.document.body.textContent;
  const waitFor = async (predicate, label) => {
    for (let i = 0; i < 100; i += 1) {
      if (predicate()) return;
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    }
    assert.fail(`timed out waiting for ${label}`);
  };
  const click = async (label) => {
    await waitFor(() => button(label), `the button ${label}`);
    await act(async () => button(label).click());
  };

  const posts = [];
  let undoFails = true;
  try {
    const { httpClient } = await server.ssrLoadModule("/src/services/http/index.ts");
    httpClient.defaults.adapter = async (config) => {
      const data = JSON.parse(config.data);
      posts.push({ url: config.url, data });
      const respond = (status, body) => {
        const response = { status, data: body, headers: {}, config, statusText: "" };
        if (status < 400) return response;
        throw Object.assign(new Error("refused"), { isAxiosError: true, response, config });
      };
      if (config.url.endsWith("/messages"))
        return respond(200, { reply: ANSWERS[data.text] ?? "Ok" });
      if (data.previewToken === "tok-stale")
        return respond(409, { code: "preview_stale", message: "Dữ liệu vừa thay đổi." });
      if (data.previewToken === "undo-1" && undoFails) {
        undoFails = false;
        return respond(502, {});
      }
      return respond(200, {
        summary: data.previewToken === "undo-1" ? "Lớp A1 về bản nháp" : "Khai giảng Lớp A1",
        page: "/admin/classes",
        undoToken: data.previewToken === "undo-1" ? null : "undo-1",
        warning: null,
      });
    };
    const { AskAiButton, AssistantChatProvider, AssistantDock } = await server.ssrLoadModule(
      "/src/modules/admin/assistant/index.ts",
    );
    const { useAssistantChat } = await server.ssrLoadModule(
      "/src/modules/admin/assistant/hooks/useAssistantChat.ts",
    );
    let chat;
    const Probe = () => {
      chat = useAssistantChat();
      return null;
    };
    const client = new QueryClient();
    client.setQueryData(["admin", "classes"], []);
    await act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { initialEntries: ["/admin"] },
            h(AssistantChatProvider, null, h(Probe), h(AskAiButton), h(AssistantDock)),
          ),
        ),
      ),
    );
    await click("Hỏi AI");
    assert.match(body(), /Bạn cần xem hay làm gì\?/);

    await act(async () => chat.send("khai giảng lớp A1"));
    assert.match(body(), /Bản nháp/);
    assert.equal(posts.length, 1, "nothing runs before the confirmation");
    await click("Xác nhận");
    await waitFor(() => button("Hoàn tác"), "the way back");
    assert.deepEqual(posts[1], {
      url: "/identity/api/v1/admin/assistant/actions/execute",
      data: { previewToken: "tok-1" },
    });
    assert.equal(button("Xác nhận"), undefined);
    assert.equal(client.getQueryState(["admin", "classes"]).isInvalidated, true);
    assert.ok(window.document.querySelector('a[href="/admin/classes"]'));

    // A failed undo can be tried again.
    await click("Hoàn tác");
    await waitFor(() => /Trợ lý đang bận/.test(body()), "the undo error");
    await click("Hoàn tác");
    await waitFor(() => /Đã hoàn tác\. Lớp A1 về bản nháp/.test(body()), "the undone line");
    assert.equal(button("Hoàn tác"), undefined);

    // Data changed since the preview: the card closes and says why.
    await act(async () => chat.send("tạm dừng lớp A1"));
    assert.match(posts.at(-1).data.context.at(-1).text, /Đã làm rồi hoàn tác/);
    await click("Xác nhận");
    await waitFor(() => /Dữ liệu vừa thay đổi/.test(body()), "the stale message");
    assert.equal(button("Xác nhận"), undefined);

    // A choice sends its id and shows only its label.
    await act(async () => chat.send("dời buổi học"));
    assert.doesNotMatch(body(), new RegExp(ID));
    await click("Dời buổi Buổi 1");
    assert.equal(posts.at(-1).data.text, `Dời buổi Buổi 1 (mã ${ID})`);
    assert.doesNotMatch(body(), new RegExp(ID));
    assert.equal(button("Dời buổi Buổi 2").disabled, true, "older choices are closed");
  } finally {
    await act(async () => root.unmount());
    await server.close();
  }
});
