import { AppDataSource } from "./data-source.js";
import { Service } from "../modules/services/entities/service.entity.js";

const initialServices = [
  {
    name: "Higienização de sofá",
    price: "150.00",
    durationMinutes: 120,
  },
  {
    name: "Higienização de colchão",
    price: "200.00",
    durationMinutes: 90,
  },
];

async function seedServices(): Promise<void> {
  try {
    await AppDataSource.initialize();
    const repository = AppDataSource.getRepository(Service);

    for (const serviceData of initialServices) {
      const existingService = await repository.findOneBy({
        name: serviceData.name,
      });

      if (existingService) {
        console.log(`Service already exists, keeping it unchanged: ${serviceData.name}`);
        continue;
      }

      const service = repository.create(serviceData);
      await repository.save(service);
      console.log(`Created initial service: ${serviceData.name}`);
    }
  } catch (error) {
    console.error("Failed to seed initial services:", error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

await seedServices();
