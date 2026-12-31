import type { GatewayPaymentStatus } from "../../../modules/payments/entities/payment.entity.js";

export type PixStatus = GatewayPaymentStatus;

export interface CreatePixRequest {
  amount: number;
  currency: "BRL";
  reference: string;
  method: "pix";
  description?: string;
}

export interface PixResponse {
  id: string;
  amount: number;
  currency: string;
  reference: string;
  type: "pix";
  status: PixStatus;
  environment: string;
  simulated: boolean;
  created_at: string;
  pix_code?: string;
}
