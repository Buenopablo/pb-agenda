import express from "express";
import cors, { type CorsOptions } from "cors";
import swaggerUi from "swagger-ui-express";

import { serviceRoutes } from "./modules/services/routes/service.routes.js";
import { customerRoutes } from "./modules/customers/routes/customer.routes.js";
import { appointmentRoutes } from "./modules/appointments/routes/appointment.routes.js";
import { paymentRoutes } from "./modules/payments/routes/payment.routes.js";
import { swaggerSpec } from "./config/swagger.js";
import { summarizeError } from "./shared/errors/safe-error-summary.js";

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

app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) {
    return next(error);
  }

  const errorType =
    typeof error === "object" && error !== null && "type" in error
      ? error.type
      : undefined;
  const status =
    errorType === "entity.parse.failed"
      ? 400
      : errorType === "entity.too.large"
        ? 413
        : 500;

  console.error("Unhandled API error", summarizeError(error));

  return res.status(status).json({
    message: status === 500 ? "Internal server error" : "Invalid request body",
  });
});

export { app };
