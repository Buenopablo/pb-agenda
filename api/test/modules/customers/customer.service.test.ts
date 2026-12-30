import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "@jest/globals";

import type { DeepPartial, FindManyOptions, FindOneOptions } from "typeorm";

import { AppDataSource } from "../../../src/database/data-source.js";
import { Customer } from "../../../src/modules/customers/entities/customer.entity.js";
import { CustomerService } from "../../../src/modules/customers/services/customer.service.js";

describe("CustomerService", () => {
  let customerService: CustomerService;

  const mockRepository = {
    find: jest.fn<
      (options: FindManyOptions<Customer>) => Promise<Customer[]>
    >(),

    findOne:
      jest.fn<
        (options: FindOneOptions<Customer>) => Promise<Customer | null>
      >(),

    create: jest.fn<(entityLike: DeepPartial<Customer>) => Customer>(),

    save: jest.fn<(entity: Customer) => Promise<Customer>>(),
  };

  beforeEach(() => {
    jest
      .spyOn(AppDataSource, "getRepository")
      .mockReturnValue(mockRepository as never);

    customerService = new CustomerService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("findAll", () => {
    it("should return all customers ordered by name", async () => {
      const customers = [
        {
          id: "customer-uuid-1",
          name: "Ana Silva",
          email: "ana@example.com",
          phone: "48999999999",
        },
        {
          id: "customer-uuid-2",
          name: "Carlos Souza",
          email: "carlos@example.com",
          phone: "48988888888",
        },
      ] as Customer[];

      mockRepository.find.mockResolvedValue(customers);

      const result = await customerService.findAll();

      expect(result).toEqual(customers);

      expect(mockRepository.find).toHaveBeenCalledWith({
        order: {
          name: "ASC",
        },
      });
    });

    it("should return an empty array when there are no customers", async () => {
      mockRepository.find.mockResolvedValue([]);

      const result = await customerService.findAll();

      expect(result).toEqual([]);
      expect(mockRepository.find).toHaveBeenCalledTimes(1);
    });

    it("should propagate an error when the repository fails", async () => {
      const error = new Error("Database error");

      mockRepository.find.mockRejectedValue(error);

      await expect(customerService.findAll()).rejects.toThrow("Database error");
    });
  });

  describe("findById", () => {
    it("should return a customer when it exists", async () => {
      const customer = {
        id: "customer-uuid",
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "48999999999",
      } as Customer;

      mockRepository.findOne.mockResolvedValue(customer);

      const result = await customerService.findById(customer.id);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: customer.id,
        },
      });

      expect(result).toEqual(customer);
    });

    it("should return null when the customer does not exist", async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await customerService.findById("non-existent-id");

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: "non-existent-id",
        },
      });

      expect(result).toBeNull();
    });

    it("should propagate an error when the repository fails", async () => {
      mockRepository.findOne.mockRejectedValue(new Error("Database error"));

      await expect(customerService.findById("customer-uuid")).rejects.toThrow(
        "Database error",
      );
    });
  });

  describe("create", () => {
    it("should create a customer with the provided data", async () => {
      const customerData = {
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "48999999999",
        street: "Rua das Flores",
        number: "100",
        complement: "Apartamento 202",
        neighborhood: "Centro",
        city: "Florianópolis",
        state: "SC",
        zipCode: "88000000",
      };

      const createdCustomer = {
        id: "customer-uuid",
        ...customerData,
      } as Customer;

      mockRepository.create.mockReturnValue(createdCustomer);
      mockRepository.save.mockResolvedValue(createdCustomer);

      const result = await customerService.create(customerData);

      expect(mockRepository.create).toHaveBeenCalledWith(customerData);
      expect(mockRepository.save).toHaveBeenCalledWith(createdCustomer);
      expect(result).toEqual(createdCustomer);
    });

    it("should create a customer without address information", async () => {
      const customerData = {
        name: "Carlos Souza",
        email: "carlos@example.com",
        phone: "48988888888",
      };

      const createdCustomer = {
        id: "customer-uuid",
        ...customerData,
      } as Customer;

      mockRepository.create.mockReturnValue(createdCustomer);
      mockRepository.save.mockResolvedValue(createdCustomer);

      const result = await customerService.create(customerData);

      expect(mockRepository.create).toHaveBeenCalledWith(customerData);
      expect(result).toEqual(createdCustomer);
    });

    it("should propagate an error when saving the customer fails", async () => {
      const customerData = {
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "48999999999",
      };

      const customer = {
        id: "customer-uuid",
        ...customerData,
      } as Customer;

      mockRepository.create.mockReturnValue(customer);
      mockRepository.save.mockRejectedValue(new Error("Email already exists"));

      await expect(customerService.create(customerData)).rejects.toThrow(
        "Email already exists",
      );
    });
  });
});
