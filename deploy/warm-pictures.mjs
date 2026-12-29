/**
 * Makes every size of every picture on the public pages once, right after a build, and leaves them in .next/cache.
 * The free demo (render.yaml) is too slow to make them while somebody waits, and it forgets its cache when it sleeps.
 */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { availableParallelism } from "node:os";

const PORT = "3199";
const SITE = `http://127.0.0.1:${PORT}`;
const PAGES = ["", "/services", "/gallery", "/stylists", "/about", "/contact", "/book", "/sign-in"];

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", PORT], {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "production", APP_URL: SITE },
});
try {
  for (let tries = 0; !(await fetch(`${SITE}/api/health`).catch(() => null))?.ok; tries++) {
    if (tries > 60 || server.exitCode !== null) throw new Error("The website did not start.");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  const pictures = new Set();
  for (const page of PAGES) {
    const response = await fetch(`${SITE}/en${page}`);
    if (!response.ok) throw new Error(`${page || "/"} answered ${response.status}`);
    for (const [url] of (await response.text()).matchAll(/\/_next\/image\?url=[^"\s]+/g)) pictures.add(url.replaceAll("&amp;", "&"));
  }
  if (pictures.size === 0) throw new Error("No pictures were found.");
  const waiting = [...pictures];
  const work = async () => {
    for (let url = waiting.pop(); url; url = waiting.pop()) {
      const response = await fetch(SITE + url, { headers: { Accept: "image/avif,image/webp" } });
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      await response.arrayBuffer();
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, work));
  console.log(`${pictures.size} pictures are ready.`);
} finally {
  if (server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
