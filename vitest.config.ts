import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolve = {
  alias: {
    "@": fileURLToPath(new URL("./src", import.meta.url)),
    // Next.js provides this guard at build time; tests run on the server side only.
    "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
  },
};
const server = { deps: { inline: ["next-intl"] } };

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], server } },
      {
        resolve,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: "tests/integration/global-setup.ts",
          setupFiles: "tests/integration/setup.ts",
          fileParallelism: false, // the files share one database
          testTimeout: 30_000,
          server,
        },
      },
    ],
  },
});
