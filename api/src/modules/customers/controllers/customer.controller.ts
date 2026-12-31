import { Request, Response } from "express";
import { CustomerService } from "../services/customer.service.js";
import { createCustomerSchema } from "../schemas/customer.schema.js";

import { QueryFailedError } from "typeorm";
import type { Customer } from "../entities/customer.entity.js";
import { summarizeError } from "../../../shared/errors/safe-error-summary.js";

function toCustomerCreatedResponse(customer: Customer) {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
  };
}

function toCustomerLookupResponse(customer: Customer) {
  return { id: customer.id };
}

export class CustomerController {
  private customerService = new CustomerService();

  async findAll(_req: Request, res: Response): Promise<Response> {
    try {
      const customers = await this.customerService.findAll();

      return res.status(200).json(customers.map(toCustomerLookupResponse));
    } catch (error) {
      console.error("Customer list failed", summarizeError(error));

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async findById(req: Request, res: Response): Promise<Response> {
    const id = String(req.params.id);

    try {
      const customer = await this.customerService.findById(id);

      if (!customer) {
        return res.status(404).json({
          message: "Customer not found",
        });
      }

      return res.status(200).json(toCustomerLookupResponse(customer));
    } catch (error) {
      console.error("Customer lookup failed", {
        customerId: id,
        ...summarizeError(error),
      });

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async create(req: Request, res: Response): Promise<Response> {
    try {
      const validation = createCustomerSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          message: "Invalid customer data",
          errors: validation.error.issues,
        });
      }

      const customer = await this.customerService.create(validation.data);

      return res.status(201).json(toCustomerCreatedResponse(customer));
    } catch (error) {
      console.error("Customer creation failed", summarizeError(error));

      if (
        error instanceof QueryFailedError &&
        "code" in error.driverError &&
        error.driverError.code === "23505"
      ) {
        return res.status(409).json({
          message: "Customer email already exists",
        });
      }

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
