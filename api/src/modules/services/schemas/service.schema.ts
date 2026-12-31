import { z } from "zod";

export const createServiceSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().nullable().optional(),
  price: z.number().positive().max(99_999_999.99),
  durationMinutes: z.number().int().positive().max(2_147_483_647),
});
