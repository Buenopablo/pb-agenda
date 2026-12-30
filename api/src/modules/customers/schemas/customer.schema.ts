import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().min(3).max(120),
  email: z.email().max(150),
  phone: z.string().min(8).max(20),
});
