import { AppDataSource } from "../../../database/data-source.js";
import { Service } from "../entities/service.entity.js";

export class ServiceService {
  private repository = AppDataSource.getRepository(Service);

  async findAll(): Promise<Service[]> {
    return this.repository.find({
      where: {
        active: true,
      },
      order: {
        name: "ASC",
      },
    });
  }

  async create(data: {
    name: string;
    description?: string | null;
    price: number;
    durationMinutes: number;
  }): Promise<Service> {
    const service = this.repository.create({
      name: data.name,
      description: data.description ?? null,
      price: data.price.toFixed(2),
      durationMinutes: data.durationMinutes,
    });

    return this.repository.save(service);
  }

  async findById(id: string): Promise<Service | null> {
    return this.repository.findOne({
      where: {
        id,
        active: true,
      },
    });
  }
}
