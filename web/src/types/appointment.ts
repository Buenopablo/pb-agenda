export interface CreateAppointmentInput {
  customerId: string;
  serviceId: string;
  scheduledAt: string;
}

export interface Appointment {
  id: string;
  scheduledAt: string;
  price: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
}
