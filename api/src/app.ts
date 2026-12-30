import express from "express";
import cors from "cors";

import { serviceRoutes } from "./modules/services/routes/service.routes.js";
import { customerRoutes } from "./modules/customers/routes/customer.routes.js";
import { appointmentRoutes } from "./modules/appointments/routes/appointment.routes.js";
import { paymentRoutes } from "./modules/payments/routes/payment.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  return res.status(200).json({
    status: "ok",
    message: "PB Agenda API is running",
  });
});

app.use("/services", serviceRoutes);
app.use("/customers", customerRoutes);
app.use("/appointments", appointmentRoutes);
app.use("/payments", paymentRoutes);

export { app };
