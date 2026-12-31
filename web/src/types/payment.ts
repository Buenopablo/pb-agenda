export type PaymentStatus =
  | "creating"
  | "unknown"
  | "pending"
  | "approved"
  | "declined"
  | "cancelled"
  | "failed";

export interface Payment {
  id: string;
  amount: string;
  pixCode: string | null;
  status: PaymentStatus;
  simulated: boolean;
}

export type PaymentLookup = Pick<Payment, "id" | "status">;
