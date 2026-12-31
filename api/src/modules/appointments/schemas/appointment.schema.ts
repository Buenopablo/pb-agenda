import { z } from "zod";

export const createAppointmentSchema = z.object({
  customerId: z.uuid(),
  serviceId: z.uuid(),
  scheduledAt: z.iso.datetime({ offset: true }),
});

export const appointmentAvailabilitySchema = z.object({
  date: z.iso.date(),
  serviceId: z.uuid(),
});
