import { z } from "zod";

export const createAppointmentSchema = z.object({
  customerId: z.uuid(),
  serviceId: z.uuid(),
  scheduledAt: z.iso.datetime({ offset: true }),
});
