import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(3).max(120),
  email: z.email().max(150),
  phone: z.string().min(8).max(20),

  street: z.string().trim().min(1).max(150),
  number: z.string().trim().min(1).max(20),
  complement: z.string().max(100).nullable().optional(),
  neighborhood: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().length(2),
  zipCode: z.string().trim().regex(/^(?:\d{8}|\d{5}-\d{3})$/),
});
