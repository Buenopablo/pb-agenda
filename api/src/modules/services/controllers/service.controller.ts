import { Request, Response } from "express";
import { ServiceService } from "../services/service.service.js";
import { createServiceSchema } from "../schemas/service.schema.js";

export class ServiceController {
  private serviceService = new ServiceService();

  async findAll(_req: Request, res: Response): Promise<Response> {
    try {
      const services = await this.serviceService.findAll();

      return res.status(200).json(services);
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

      return res.status(200).json(service);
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

      return res.status(201).json(service);
    } catch (error) {
      console.error("Error creating service:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
