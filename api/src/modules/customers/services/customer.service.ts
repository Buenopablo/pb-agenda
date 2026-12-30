import { AppDataSource } from "../../../database/data-source.js";
import { Customer } from "../entities/customer.entity.js";

export class CustomerService {
  private repository = AppDataSource.getRepository(Customer);

  async findAll(): Promise<Customer[]> {
    return this.repository.find({
      order: {
        name: "ASC",
      },
    });
  }

  async findById(id: string): Promise<Customer | null> {
    return this.repository.findOne({
      where: {
        id,
      },
    });
  }

  async create(data: {
    name: string;
    email: string;
    phone: string;
  }): Promise<Customer> {
    const customer = this.repository.create({
      name: data.name,
      email: data.email,
      phone: data.phone,
    });

    return this.repository.save(customer);
  }
}
