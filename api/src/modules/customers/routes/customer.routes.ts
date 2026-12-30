import { Router } from "express";
import { CustomerController } from "../controllers/customer.controller.js";

const customerRoutes = Router();

const customerController = new CustomerController();

customerRoutes.get("/", (req, res) => customerController.findAll(req, res));

customerRoutes.get("/:id", (req, res) => customerController.findById(req, res));

customerRoutes.post("/", (req, res) => customerController.create(req, res));

export { customerRoutes };
