import { Router } from "express";
import { CustomerController } from "../controllers/customer.controller.js";
import { validateUuidParam } from "../../../shared/middleware/validate-uuid-param.js";

const customerRoutes = Router();

const customerController = new CustomerController();

/**
 * @openapi
 * /customers:
 *   get:
 *     summary: Lista todos os clientes
 *     tags:
 *       - Customers
 *     responses:
 *       200:
 *         description: Lista de clientes retornada com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/CustomerLookupResponse'
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
customerRoutes.get("/", (req, res) => customerController.findAll(req, res));

/**
 * @openapi
 * /customers/{id}:
 *   get:
 *     summary: Busca um cliente pelo ID
 *     tags:
 *       - Customers
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador UUID do cliente.
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Cliente encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CustomerLookupResponse'
 *       400:
 *         description: ID inválido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Cliente não encontrado.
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
customerRoutes.get(
  "/:id",
  validateUuidParam("customer"),
  (req, res) => customerController.findById(req, res),
);

/**
 * @openapi
 * /customers:
 *   post:
 *     summary: Cadastra um novo cliente
 *     tags:
 *       - Customers
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateCustomerInput'
 *     responses:
 *       201:
 *         description: Cliente cadastrado com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CustomerCreatedResponse'
 *       400:
 *         description: Dados inválidos.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Invalid customer data
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 *       409:
 *         description: E-mail já cadastrado.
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
customerRoutes.post("/", (req, res) => customerController.create(req, res));

export { customerRoutes };
