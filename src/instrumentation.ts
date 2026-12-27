export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertSafeStartup } = await import("./server/startup");
    try {
      await assertSafeStartup();
    } catch (error) {
      // Next.js would keep running and answer every request with an error.
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }
}
