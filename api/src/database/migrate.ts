import { AppDataSource } from "./data-source.js";

async function migrate(): Promise<void> {
  try {
    await AppDataSource.initialize();
    const appliedMigrations = await AppDataSource.runMigrations();

    if (appliedMigrations.length === 0) {
      console.log("No pending database migrations.");
      return;
    }

    for (const migration of appliedMigrations) {
      console.log(`Applied migration: ${migration.name}`);
    }
  } catch (error) {
    console.error("Failed to run database migrations:", error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

await migrate();
