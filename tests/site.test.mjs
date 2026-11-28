// 사이트 점검: 모든 페이지가 기본 꼴을 갖추고, 사이트 안 링크·스타일 파일이 실제로 있는지 본다(네트워크 없이).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const pages = readdirSync(root).filter(f => f.endsWith(".html"));

test("페이지가 하나 이상 있다", () => assert.ok(pages.length > 0));

for (const page of pages) {
  const html = readFileSync(path.join(root, page), "utf8");
  test(`${page}: 한국어·문자셋·화면폭·제목이 있다`, () => {
    assert.match(html, /<html[^>]*lang="ko"/);
    assert.match(html, /<meta charset="utf-8">/i);
    assert.match(html, /<meta name="viewport"/);
    assert.match(html, /<title>[^<]+<\/title>/);
  });
  test(`${page}: 사이트 안 링크가 깨지지 않았다`, () => {
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1])
      .filter(u => !/^(https?:|mailto:|tel:|#|data:)/.test(u));
    for (const u of refs) {
      const clean = u.split(/[?#]/)[0];
      const target = clean === "./" || clean === "" ? "index.html" : clean.replace(/^\.\//, "");
      assert.ok(existsSync(path.join(root, target)), `${page} → ${u} 파일 없음`);
    }
  });
}
