/** Calls the job address every minute. Run it beside the website: npm run jobs */
import "dotenv/config";

const { APP_URL, JOB_SECRET } = process.env;
if (!APP_URL || !JOB_SECRET) {
  console.error("Set APP_URL and JOB_SECRET first. See .env.example.");
  process.exit(1);
}
const say = (text) => console.log(`${new Date().toISOString()} ${text}`);

async function run() {
  try {
    const response = await fetch(`${APP_URL.replace(/\/+$/, "")}/api/jobs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${JOB_SECRET}` },
      signal: AbortSignal.timeout(55_000),
    });
    say(`${response.status} ${await response.text()}`);
  } catch (error) {
    say(`no answer (${error.cause?.code ?? error.name})`);
  }
}

await run();
setInterval(run, 60_000);
