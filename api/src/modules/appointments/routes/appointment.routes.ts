import { Router } from "express";
import { AppointmentController } from "../controllers/appointment.controller.js";
import { validateUuidParam } from "../../../shared/middleware/validate-uuid-param.js";

const appointmentRoutes = Router();
const appointmentController = new AppointmentController();

/**
 * @openapi
 * /appointments:
 *   get:
 *     summary: Lista todos os agendamentos
 *     tags:
 *       - Appointments
 *     responses:
 *       200:
 *         description: Lista de agendamentos retornada com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AppointmentLookupResponse'
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
appointmentRoutes.get("/", (req, res) =>
  appointmentController.findAll(req, res),
);

/**
 * @openapi
 * /appointments/availability:
 *   get:
 *     summary: Consulta horários disponíveis para agendamento
 *     tags:
 *       - Appointments
 *     parameters:
 *       - in: query
 *         name: date
 *         required: true
 *         description: Data desejada para o agendamento.
 *         schema:
 *           type: string
 *           format: date
 *           example: "2026-12-31"
 *       - in: query
 *         name: serviceId
 *         required: true
 *         description: Identificador UUID do serviço.
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Lista de horários disponíveis em formato ISO 8601.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: string
 *                 format: date-time
 *               example:
 *                 - "2026-12-31T11:00:00.000Z"
 *                 - "2026-12-31T11:30:00.000Z"
 *       400:
 *         description: Parâmetros de consulta inválidos.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Invalid availability query
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 *       404:
 *         description: Serviço não encontrado ou inativo.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
appointmentRoutes.get("/availability", (req, res) =>
  appointmentController.getAvailability(req, res),
);

/**
 * @openapi
 * /appointments/{id}:
 *   get:
 *     summary: Busca um agendamento pelo ID
 *     tags:
 *       - Appointments
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador do agendamento.
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Agendamento encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentLookupResponse'
 *       400:
 *         description: ID inválido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Agendamento não encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
appointmentRoutes.get(
  "/:id",
  validateUuidParam("appointment"),
  (req, res) => appointmentController.findById(req, res),
);

/**
 * @openapi
 * /appointments:
 *   post:
 *     summary: Cria um novo agendamento
 *     tags:
 *       - Appointments
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateAppointmentInput'
 *     responses:
 *       201:
 *         description: Agendamento criado com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AppointmentResponse'
 *       400:
 *         description: Dados inválidos ou data e horário fora das regras de agendamento.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Invalid appointment data
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 *       404:
 *         description: Cliente ou serviço não encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Horário indisponível para agendamento.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
appointmentRoutes.post("/", (req, res) =>
  appointmentController.create(req, res),
);

export { appointmentRoutes };
