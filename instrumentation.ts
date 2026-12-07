export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { runMigrations } = await import("@/db/index");
    void runMigrations().catch(() => {});
  }
}
