import express from "express";
import cors, { type CorsOptions } from "cors";
import swaggerUi from "swagger-ui-express";

import { serviceRoutes } from "./modules/services/routes/service.routes.js";
import { customerRoutes } from "./modules/customers/routes/customer.routes.js";
import { appointmentRoutes } from "./modules/appointments/routes/appointment.routes.js";
import { paymentRoutes } from "./modules/payments/routes/payment.routes.js";
import { swaggerSpec } from "./config/swagger.js";

const app = express();

const localFrontendOrigin = "http://localhost:5173";

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin) {
      callback(null, true);
      return;
    }

    const configuredOrigin = process.env.CORS_ORIGIN?.trim();
    const allowedOrigins = [localFrontendOrigin, configuredOrigin].filter(
      (value): value is string => Boolean(value),
    );

    callback(null, allowedOrigins.includes(origin));
  },
  methods: ["GET", "HEAD", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
};

app.use(cors(corsOptions));
app.use(express.json());
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Verificar disponibilidade da API
 *     description: Retorna o estado atual da API para verificar se está funcionando.
 *     responses:
 *       200:
 *         description: API funcionando corretamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 message:
 *                   type: string
 *                   example: PB Agenda API is running
 */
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
