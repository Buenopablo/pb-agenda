import { AppointmentService } from "../modules/appointments/services/appointment.service.js";
import { AppDataSource } from "./data-source.js";

async function expireAppointments(): Promise<void> {
  try {
    await AppDataSource.initialize();
    const expiredCount = await new AppointmentService(
      AppDataSource,
    ).expireUnpaidAppointments();

    console.log(`Expired ${expiredCount} unpaid appointment(s).`);
  } catch (error) {
    console.error("Failed to expire unpaid appointments:", error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

await expireAppointments();
