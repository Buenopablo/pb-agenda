import { Router } from "express";
import { ServiceController } from "../controllers/service.controller.js";

const serviceRoutes = Router();

const serviceController = new ServiceController();

serviceRoutes.get("/", (req, res) => serviceController.findAll(req, res));

serviceRoutes.post("/", (req, res) => serviceController.create(req, res));

serviceRoutes.get("/:id", (req, res) => serviceController.findById(req, res));

export { serviceRoutes };
