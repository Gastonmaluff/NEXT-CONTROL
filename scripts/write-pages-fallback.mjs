import { copyFile } from "node:fs/promises";

// Pages serves this document for missing paths without changing the browser URL.
// Copy the *built* shell so it includes Vite's base-aware, hashed assets.
await copyFile(
  new URL("../dist/index.html", import.meta.url),
  new URL("../dist/404.html", import.meta.url)
);
