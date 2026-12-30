import { Request, Response } from "express";
import { AppointmentService } from "../services/appointment.service.js";
import { createAppointmentSchema } from "../schemas/appointment.schema.js";

const appointmentService = new AppointmentService();

export class AppointmentController {
  async findAll(_req: Request, res: Response) {
    try {
      const appointments = await appointmentService.findAll();

      return res.status(200).json(appointments);
    } catch (error) {
      console.error("Error listing appointments:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async findById(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          message: "Invalid appointment ID",
        });
      }

      const appointment = await appointmentService.findById(id);

      if (!appointment) {
        return res.status(404).json({
          message: "Appointment not found",
        });
      }

      return res.status(200).json(appointment);
    } catch (error) {
      console.error("Error finding appointment:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async create(req: Request, res: Response) {
    try {
      const validation = createAppointmentSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          message: "Invalid appointment data",
          errors: validation.error.issues,
        });
      }

      const appointment = await appointmentService.create({
        ...validation.data,
        scheduledAt: new Date(validation.data.scheduledAt),
      });

      return res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof Error) {
        if (
          error.message === "Customer not found" ||
          error.message === "Service not found"
        ) {
          return res.status(404).json({
            message: error.message,
          });
        }
      }

      console.error("Error creating appointment:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
