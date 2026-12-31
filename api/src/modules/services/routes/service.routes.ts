import { Router } from "express";
import { ServiceController } from "../controllers/service.controller.js";
import { validateUuidParam } from "../../../shared/middleware/validate-uuid-param.js";

const serviceRoutes = Router();

const serviceController = new ServiceController();

/**
 * @openapi
 * /services:
 *   get:
 *     summary: Lista todos os serviços
 *     tags:
 *       - Services
 *     responses:
 *       200:
 *         description: Lista de serviços retornada com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/ServiceResponse'
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
serviceRoutes.get("/", (req, res) => serviceController.findAll(req, res));

/**
 * @openapi
 * /services:
 *   post:
 *     summary: Cadastra um novo serviço
 *     tags:
 *       - Services
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateServiceInput'
 *     responses:
 *       201:
 *         description: Serviço cadastrado com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ServiceResponse'
 *       400:
 *         description: Dados inválidos.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Invalid service data
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: object
 *                     additionalProperties: true
 *       500:
 *         description: Erro interno do servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
serviceRoutes.post("/", (req, res) => serviceController.create(req, res));

/**
 * @openapi
 * /services/{id}:
 *   get:
 *     summary: Busca um serviço pelo ID
 *     tags:
 *       - Services
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Identificador UUID do serviço.
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Serviço encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ServiceResponse'
 *       400:
 *         description: ID inválido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Serviço não encontrado.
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
serviceRoutes.get(
  "/:id",
  validateUuidParam("service"),
  (req, res) => serviceController.findById(req, res),
);

export { serviceRoutes };
