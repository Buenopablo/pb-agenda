import { Router } from "express";
import { AppointmentController } from "../controllers/appointment.controller.js";

const appointmentRoutes = Router();
const appointmentController = new AppointmentController();

appointmentRoutes.get("/", (req, res) =>
  appointmentController.findAll(req, res),
);

appointmentRoutes.get("/availability", (req, res) =>
  appointmentController.getAvailability(req, res),
);

appointmentRoutes.get("/:id", (req, res) =>
  appointmentController.findById(req, res),
);

appointmentRoutes.post("/", (req, res) =>
  appointmentController.create(req, res),
);

export { appointmentRoutes };
