import { Request, Response } from "express";
import { ServiceService } from "../services/service.service.js";
import { createServiceSchema } from "../schemas/service.schema.js";
import type { Service } from "../entities/service.entity.js";
import { summarizeError } from "../../../shared/errors/safe-error-summary.js";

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
      console.error("Service list failed", summarizeError(error));

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async findById(req: Request, res: Response): Promise<Response> {
    const id = String(req.params.id);

    try {
      const service = await this.serviceService.findById(id);

      if (!service) {
        return res.status(404).json({
          message: "Service not found",
        });
      }

      return res.status(200).json(toServiceResponse(service));
    } catch (error) {
      console.error("Service lookup failed", {
        serviceId: id,
        ...summarizeError(error),
      });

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
      console.error("Service creation failed", summarizeError(error));

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
