import { Request, Response } from "express";
import { AppointmentService } from "../services/appointment.service.js";
import {
  appointmentAvailabilitySchema,
  createAppointmentSchema,
} from "../schemas/appointment.schema.js";
import type { Appointment } from "../entities/appointment.entity.js";
import { summarizeError } from "../../../shared/errors/safe-error-summary.js";

function toAppointmentResponse(appointment: Appointment) {
  return {
    id: appointment.id,
    scheduledAt: appointment.scheduledAt.toISOString(),
    status: appointment.status,
  };
}

function toAppointmentLookupResponse(appointment: Appointment) {
  return { id: appointment.id };
}

const appointmentService = new AppointmentService();

export class AppointmentController {
  async findAll(_req: Request, res: Response) {
    try {
      const appointments = await appointmentService.findAll();
      return res
        .status(200)
        .json(appointments.map(toAppointmentLookupResponse));
    } catch (error) {
      console.error("Appointment list failed", summarizeError(error));
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  async findById(req: Request, res: Response) {
    const id = String(req.params.id);

    try {
      const appointment = await appointmentService.findById(id);

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      return res.status(200).json(toAppointmentLookupResponse(appointment));
    } catch (error) {
      console.error("Appointment lookup failed", {
        appointmentId: id,
        ...summarizeError(error),
      });
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  async getAvailability(req: Request, res: Response) {
    const validation = appointmentAvailabilitySchema.safeParse(req.query);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid availability query",
        errors: validation.error.issues,
      });
    }

    try {
      const { date, serviceId } = validation.data;
      const slots = await appointmentService.getAvailability(date, serviceId);

      return res.status(200).json(slots);
    } catch (error) {
      if (error instanceof Error && error.message === "Service not found") {
        return res.status(404).json({ message: error.message });
      }

      console.error("Appointment availability lookup failed", {
        serviceId: validation.data.serviceId,
        ...summarizeError(error),
      });
      return res.status(500).json({ message: "Internal server error" });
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

      return res.status(201).json(toAppointmentResponse(appointment));
    } catch (error) {
      if (error instanceof Error) {
        if (
          error.message === "Customer not found" ||
          error.message === "Service not found"
        ) {
          return res.status(404).json({ message: error.message });
        }

        if (
          error.message === "Invalid appointment date" ||
          error.message === "Invalid appointment time"
        ) {
          return res.status(400).json({ message: error.message });
        }

        if (error.message === "Appointment time unavailable") {
          return res.status(409).json({ message: error.message });
        }
      }

      console.error("Appointment creation failed", summarizeError(error));
      return res.status(500).json({ message: "Internal server error" });
    }
  }
}
