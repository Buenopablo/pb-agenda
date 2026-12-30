import { z } from "zod";

export const createPaymentSchema = z.object({
  appointmentId: z.uuid(),
});
