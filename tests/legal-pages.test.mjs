import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, matchRoutes, useRoutes } from "react-router-dom";
import { createServer } from "vite";

test("terms and privacy pages: public routes, contents and the in-app version", async () => {
  const server = await createServer({
    cacheDir: "node_modules/.vite-legal-pages-tests",
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
  try {
    const { legalRoutes } = await server.ssrLoadModule("/src/modules/legal/index.ts");
    const Routes = () => useRoutes(legalRoutes);
    const render = (url) =>
      renderToStaticMarkup(
        createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes)),
      );

    for (const [path, title, count] of [
      ["/terms", "Điều khoản sử dụng", 8],
      ["/privacy", "Chính sách bảo mật", 7],
    ]) {
      assert.equal(matchRoutes(legalRoutes, path)[0].route.handle.chrome, "bare-in-app");
      const web = render(path);
      assert.match(web, new RegExp(`<h1>${title}</h1>`));
      assert.match(web, new RegExp(`Mục lục, ${count} mục`));
      assert.match(web, /<footer/);
      assert.match(web, /aria-label="Đường dẫn trang"/);
      // Every contents link points at a section of the page.
      const targets = new Set(
        [...web.matchAll(/href="#([a-z-]+)" class="[^"]*toc/gi)].map((m) => m[1]),
      );
      assert.equal(targets.size, count);
      for (const id of targets) assert.ok(web.includes(`<section id="${id}"`), id);
      // The footer links to both pages.
      for (const to of ["/terms", "/privacy"]) assert.ok(web.includes(`href="${to}"`), to);

      const app = render(`${path}?from=app`);
      for (const html of [web, app]) {
        // Every fact is filled in: no "[label]" placeholder in the visible text.
        assert.doesNotMatch(html.replace(/<[^>]*>/g, ""), /\[[^\]]*\]/);
        assert.doesNotMatch(html, /hoàn tiền/i);
        assert.match(html, /Có hiệu lực từ 10\.10\.2026/);
        assert.ok(html.includes('href="mailto:support@toeicspace.vn"'));
      }
      assert.doesNotMatch(app, /<footer/);
      assert.doesNotMatch(app, /aria-label="(Đường dẫn trang|Trang pháp lý)"/);
      assert.doesNotMatch(app, /href="\/profile/);
    }
    const privacy = render("/privacy").replace(/<[^>]*>/g, "");
    assert.match(privacy, /xóa hẳn sau ngày 10\.10\.2027\./);
    assert.match(privacy, /được giữ đến ngày 10\.10\.2027 để đối soát/);
    assert.ok(render("/terms?from=app").includes('href="/privacy?from=app"'));
    assert.ok(render("/privacy").includes('href="/profile"'));
  } finally {
    await server.close();
  }
});
