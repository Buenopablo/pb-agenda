import { z } from "zod";

export const createServiceSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().nullable().optional(),
  price: z.number().positive(),
  durationMinutes: z.number().int().positive(),
});
