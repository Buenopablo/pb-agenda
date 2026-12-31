import { Request, Response } from "express";
import { PaymentService } from "../services/payment.service.js";
import { createPaymentSchema } from "../schemas/payment.schema.js";
import type { Payment } from "../entities/payment.entity.js";
import { summarizeError } from "../../../shared/errors/safe-error-summary.js";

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
    const id = String(req.params.id);

    try {
      const payment = await this.paymentService.findById(id);

      if (!payment) {
        return res.status(404).json({
          message: "Payment not found",
        });
      }

      return res.status(200).json(toPaymentLookupResponse(payment));
    } catch (error) {
      console.error("Payment lookup failed", {
        paymentId: id,
        ...summarizeError(error),
      });

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  async syncStatus(req: Request, res: Response): Promise<Response> {
    const id = String(req.params.id);

    try {
      const payment = await this.paymentService.syncStatus(id);

      if (!payment) {
        return res.status(404).json({
          message: "Payment not found",
        });
      }

      return res.status(200).json(toPaymentResponse(payment));
    } catch (error) {
      console.error("Payment status synchronization failed", {
        paymentId: id,
        ...summarizeError(error),
      });

      return res.status(502).json({
        message: "Failed to synchronize payment status with gateway",
      });
    }
  }

  async create(req: Request, res: Response): Promise<Response> {
    let appointmentId: string | undefined;

    try {
      const validation = createPaymentSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          message: "Invalid payment data",
          errors: validation.error.issues,
        });
      }

      appointmentId = validation.data.appointmentId;
      const result = await this.paymentService.create(
        appointmentId,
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

      console.error("Payment creation failed", {
        ...(appointmentId ? { appointmentId } : {}),
        ...summarizeError(error),
      });

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
