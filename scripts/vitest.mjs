// Windows terminals may report the folder as c:\ while Vitest uses C:\. Node then loads Vitest twice and
// every test fails, so start it from the path exactly as the system spells it.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const root = realpathSync.native(process.cwd());
const { status } = spawnSync(process.execPath, [join(root, "node_modules/vitest/vitest.mjs"), ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
});
process.exit(status ?? 1);
