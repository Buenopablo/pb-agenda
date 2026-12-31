import { Request, Response } from "express";
import { ServiceService } from "../services/service.service.js";
import { createServiceSchema } from "../schemas/service.schema.js";
import type { Service } from "../entities/service.entity.js";

function toServiceResponse(service: Service) {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    price: service.price,
    durationMinutes: service.durationMinutes,
  };
}

export class ServiceController {
  private serviceService = new ServiceService();

  async findAll(_req: Request, res: Response): Promise<Response> {
    try {
      const services = await this.serviceService.findAll();

      return res.status(200).json(services.map(toServiceResponse));
    } catch (error) {
      console.error("Error fetching services:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async findById(req: Request, res: Response): Promise<Response> {
    try {
      const id = req.params.id;

      if (typeof id !== "string") {
        return res.status(400).json({
          message: "Invalid service ID",
        });
      }

      const service = await this.serviceService.findById(id);

      if (!service) {
        return res.status(404).json({
          message: "Service not found",
        });
      }

      return res.status(200).json(toServiceResponse(service));
    } catch (error) {
      console.error("Error fetching service:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async create(req: Request, res: Response): Promise<Response> {
    try {
      const validation = createServiceSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          message: "Invalid service data",
          errors: validation.error.issues,
        });
      }

      const service = await this.serviceService.create(validation.data);

      return res.status(201).json(toServiceResponse(service));
    } catch (error) {
      console.error("Error creating service:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
