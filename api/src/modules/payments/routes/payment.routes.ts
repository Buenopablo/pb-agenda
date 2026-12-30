import { Router } from "express";
import { PaymentController } from "../controllers/payment.controller.js";

const paymentRoutes = Router();

const paymentController = new PaymentController();

paymentRoutes.post("/", (req, res) => paymentController.create(req, res));
paymentRoutes.post("/:id/status", (req, res) =>
  paymentController.syncStatus(req, res),
);
paymentRoutes.get("/:id", (req, res) => paymentController.findById(req, res));

export { paymentRoutes };
