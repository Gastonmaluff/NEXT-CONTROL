import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const dist = new URL("../dist/", import.meta.url);

// Run after npm run build.
test("GitHub Pages fallback opens the built SPA with base-relative assets", async () => {
  const index = await readFile(new URL("index.html", dist), "utf8");
  const fallback = await readFile(new URL("404.html", dist), "utf8");
  assert.equal(fallback, index);

  const base = "/NEXT-CONTROL/";
  const script = index.match(/<script type="module"[^>]*src="([^"]+)"/)?.[1];
  const css = index.match(/<link rel="stylesheet"[^>]*href="([^"]+)"/)?.[1];
  for (const asset of [script, css]) {
    assert.ok(asset?.startsWith(base + "assets/"));
    await access(new URL(asset.slice(base.length), dist));
  }
});
