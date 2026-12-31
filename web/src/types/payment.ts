export type PaymentStatus = "pending" | "approved" | "declined" | "cancelled";

export interface Payment {
  id: string;
  amount: string;
  pixCode: string | null;
  status: PaymentStatus;
  simulated: boolean;
}
