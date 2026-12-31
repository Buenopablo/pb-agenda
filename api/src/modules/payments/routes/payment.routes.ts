import { Router } from "express";
import { PaymentController } from "../controllers/payment.controller.js";
import { validateUuidParam } from "../../../shared/middleware/validate-uuid-param.js";

const paymentRoutes = Router();

const paymentController = new PaymentController();

/**
 * @openapi
 * /payments:
 *   post:
 *     tags:
 *       - Payments
 *     summary: Criar pagamento via Pix
 *     description: Cria uma intenção Pix ou retorna a intenção existente sem criar outra cobrança.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePaymentInput'
 *     responses:
 *       201:
 *         description: Pagamento criado com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaymentResponse'
 *       200:
 *         description: Intenção já existente retornada sem chamar a gateway.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaymentResponse'
 *       400:
 *         description: Dados de pagamento inválidos.
 *       404:
 *         description: Agendamento não encontrado.
 *       409:
 *         description: Agendamento cancelado ou concluído não aceita pagamento.
 *       500:
 *         description: Erro interno do servidor.
 */
paymentRoutes.post("/", (req, res) => paymentController.create(req, res));

/**
 * @openapi
 * /payments/{id}/status:
 *   post:
 *     tags:
 *       - Payments
 *     summary: Sincronizar status do pagamento
 *     description: Consulta o status do pagamento no gateway e atualiza os dados armazenados localmente.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Identificador do pagamento.
 *     responses:
 *       200:
 *         description: Status do pagamento sincronizado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaymentResponse'
 *       400:
 *         description: ID do pagamento inválido.
 *       404:
 *         description: Pagamento não encontrado.
 *       502:
 *         description: Falha ao sincronizar o status com o gateway.
 */
paymentRoutes.post(
  "/:id/status",
  validateUuidParam("payment"),
  (req, res) => paymentController.syncStatus(req, res),
);

/**
 * @openapi
 * /payments/{id}:
 *   get:
 *     tags:
 *       - Payments
 *     summary: Consultar pagamento
 *     description: Retorna os dados de um pagamento pelo seu identificador.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Identificador do pagamento.
 *     responses:
 *       200:
 *         description: Pagamento encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PaymentLookupResponse'
 *       400:
 *         description: ID do pagamento inválido.
 *       404:
 *         description: Pagamento não encontrado.
 *       500:
 *         description: Erro interno do servidor.
 */
paymentRoutes.get(
  "/:id",
  validateUuidParam("payment"),
  (req, res) => paymentController.findById(req, res),
);

export { paymentRoutes };
