import { AppDataSource } from "./database/data-source.js";
import { app } from "./app.js";

const PORT = Number(process.env.PORT) || 3000;

async function bootstrap() {
  try {
    await AppDataSource.initialize();

    console.log("Database connected successfully");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to initialize application:", error);
    process.exit(1);
  }
}

bootstrap();
