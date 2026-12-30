import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().min(3).max(120),
  email: z.email().max(150),
  phone: z.string().min(8).max(20),

  street: z.string().max(150).nullable().optional(),
  number: z.string().max(20).nullable().optional(),
  complement: z.string().max(100).nullable().optional(),
  neighborhood: z.string().max(100).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().length(2).nullable().optional(),
  zipCode: z.string().max(9).nullable().optional(),
});
