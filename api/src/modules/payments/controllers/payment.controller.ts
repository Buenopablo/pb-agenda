import { Request, Response } from "express";
import { PaymentService } from "../services/payment.service.js";
import { createPaymentSchema } from "../schemas/payment.schema.js";
import type { Payment } from "../entities/payment.entity.js";

function toPaymentResponse(payment: Payment) {
  return {
    id: payment.id,
    amount: payment.amount,
    pixCode: payment.pixCode,
    status: payment.status,
    simulated: payment.simulated,
  };
}

function toPaymentLookupResponse(payment: Payment) {
  return {
    id: payment.id,
    status: payment.status,
  };
}

export class PaymentController {
  private paymentService = new PaymentService();

  async findById(req: Request, res: Response): Promise<Response> {
    try {
      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          message: "Invalid payment ID",
        });
      }

      const payment = await this.paymentService.findById(id);

      if (!payment) {
        return res.status(404).json({
          message: "Payment not found",
        });
      }

      return res.status(200).json(toPaymentLookupResponse(payment));
    } catch (error) {
      console.error("Error fetching payment:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async syncStatus(req: Request, res: Response): Promise<Response> {
    try {
      const { id } = req.params;

      if (typeof id !== "string") {
        return res.status(400).json({
          message: "Invalid payment ID",
        });
      }

      const payment = await this.paymentService.syncStatus(id);

      if (!payment) {
        return res.status(404).json({
          message: "Payment not found",
        });
      }

      return res.status(200).json(toPaymentResponse(payment));
    } catch (error) {
      console.error("Error synchronizing payment status:", error);

      return res.status(502).json({
        message: "Failed to synchronize payment status with gateway",
      });
    }
  }

  async create(req: Request, res: Response): Promise<Response> {
    try {
      const validation = createPaymentSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          message: "Invalid payment data",
          errors: validation.error.issues,
        });
      }

      const result = await this.paymentService.create(
        validation.data.appointmentId,
      );

      return res
        .status(result.created ? 201 : 200)
        .json(toPaymentResponse(result.payment));
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === "Appointment not found") {
          return res.status(404).json({
            message: error.message,
          });
        }

        if (error.message === "Appointment is not available for payment") {
          return res.status(409).json({
            message: error.message,
          });
        }
      }

      console.error("Error creating payment:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
