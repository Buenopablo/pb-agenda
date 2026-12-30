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
    street?: string | null;
    number?: string | null;
    complement?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
    zipCode?: string | null;
  }): Promise<Customer> {
    const customer = this.repository.create(data);

    return this.repository.save(customer);
  }
}
