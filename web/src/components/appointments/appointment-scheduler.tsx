import { useEffect, useState } from "react";
import type { Customer } from "../../types/customer";
import type { Service } from "../../types/service";
import type { Appointment } from "../../types/appointment";
import {
  createAppointment,
  getAppointmentAvailability,
} from "../../services/appointment-api";

interface AppointmentSchedulerProps {
  customer: Customer;
  service: Service;
  onNewAppointment: () => void;
}

function getTodayDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function filterAvailableSlots(slots: string[], date: string): string[] {
  if (date !== getTodayDate()) {
    return slots;
  }

  const minimumTime = Date.now() + 3 * 60 * 60 * 1000;

  return slots.filter((slot) => new Date(slot).getTime() >= minimumTime);
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "full",
  }).format(new Date(value));
}

export function AppointmentScheduler({
  customer,
  service,
  onNewAppointment,
}: AppointmentSchedulerProps) {
  const [date, setDate] = useState("");
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [creating, setCreating] = useState(false);
  const [appointmentError, setAppointmentError] = useState("");
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [dateError, setDateError] = useState("");

  useEffect(() => {
    if (!date) return;

    let ignore = false;

    async function loadAvailability() {
      setLoadingSlots(true);
      setAvailabilityError("");

      try {
        const slots = await getAppointmentAvailability(date, service.id);

        if (!ignore) {
          setAvailableSlots(filterAvailableSlots(slots, date));
          setSelectedSlot("");
        }
      } catch (error) {
        if (!ignore) {
          setAvailableSlots([]);
          setSelectedSlot("");
          setAvailabilityError(
            error instanceof Error
              ? error.message
              : "Não foi possível consultar os horários.",
          );
        }
      } finally {
        if (!ignore) {
          setLoadingSlots(false);
        }
      }
    }

    void loadAvailability();

    return () => {
      ignore = true;
    };
  }, [date, service.id]);

  function handleDateChange(value: string) {
    setDateError("");
    setAvailableSlots([]);
    setSelectedSlot("");
    setAvailabilityError("");
    setAppointmentError("");

    if (!value) {
      setDate("");
      return;
    }

    const selectedDate = new Date(`${value}T12:00:00`);

    if (selectedDate.getDay() === 0) {
      setDate("");
      setDateError("Não realizamos agendamentos aos domingos.");
      return;
    }

    setDate(value);
  }

  async function handleCreateAppointment() {
    if (!selectedSlot) {
      return;
    }

    setCreating(true);
    setAppointmentError("");

    try {
      const createdAppointment = await createAppointment({
        customerId: customer.id,
        serviceId: service.id,
        scheduledAt: selectedSlot,
      });

      setAppointment(createdAppointment);
    } catch (error) {
      setAppointmentError(
        error instanceof Error
          ? error.message
          : "Não foi possível confirmar o agendamento.",
      );

      // Atualiza a disponibilidade caso outro cliente tenha reservado o horário.
      try {
        const slots = await getAppointmentAvailability(date, service.id);
        const filteredSlots = filterAvailableSlots(slots, date);

        setAvailableSlots(filteredSlots);

        if (!filteredSlots.includes(selectedSlot)) {
          setSelectedSlot("");
        }
      } catch {
        // A mensagem original do erro de criação é preservada.
      }
    } finally {
      setCreating(false);
    }
  }

  if (appointment) {
    return (
      <div className="mt-8 rounded-xl bg-pb-green/5 p-6">
        <h3 className="text-xl font-bold text-pb-green">
          Agendamento realizado!
        </h3>

        <p className="mt-3 text-sm text-pb-text/70">
          Seu horário foi registrado com sucesso.
        </p>

        <div className="mt-5 space-y-2 text-sm text-pb-text/70">
          <p>
            <strong>Serviço:</strong> {service.name}
          </p>
          <p>
            <strong>Data:</strong> {formatDate(appointment.scheduledAt)}
          </p>
          <p>
            <strong>Horário:</strong> {formatTime(appointment.scheduledAt)}
          </p>
          <p>
            <strong>Status:</strong> {appointment.status}
          </p>
          <p>
            <strong>Protocolo:</strong> {appointment.id}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewAppointment}
          className="mt-6 w-full rounded-lg bg-pb-green px-6 py-3 font-semibold text-white transition hover:bg-pb-green-dark"
        >
          Fazer novo agendamento
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8 border-t border-pb-green/10 pt-6">
      <h3 className="text-xl font-bold text-pb-green">
        Escolha a data e o horário
      </h3>

      <p className="mt-2 text-sm text-pb-text/60">
        Olá, {customer.name}. Selecione uma data para consultar os horários
        disponíveis.
      </p>

      <label className="mt-6 block">
        <span className="mb-2 block text-sm font-semibold">
          Data do agendamento
        </span>

        <input
          type="date"
          value={date}
          min={getTodayDate()}
          onChange={(event) => handleDateChange(event.target.value)}
          className="w-full rounded-lg border border-pb-green/20 px-4 py-3 outline-none transition focus:border-pb-green focus:ring-2 focus:ring-pb-green/10 md:max-w-sm"
        />
      </label>
      {dateError && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {dateError}
        </p>
      )}

      {loadingSlots && (
        <p className="mt-5 text-sm text-pb-text/70">
          Consultando horários disponíveis...
        </p>
      )}

      {availabilityError && (
        <p role="alert" className="mt-5 text-sm text-red-600">
          {availabilityError}
        </p>
      )}

      {date && !loadingSlots && !availabilityError && (
        <div className="mt-6">
          <h4 className="font-semibold text-pb-green">Horários disponíveis</h4>

          {availableSlots.length === 0 ? (
            <p className="mt-3 text-sm text-pb-text/70">
              Não há horários disponíveis para esta data. Escolha outro dia.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {availableSlots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => {
                    setSelectedSlot(slot);
                    setAppointmentError("");
                  }}
                  aria-pressed={selectedSlot === slot}
                  className={`rounded-lg border px-4 py-3 font-semibold transition ${
                    selectedSlot === slot
                      ? "border-pb-green bg-pb-green text-white"
                      : "border-pb-green/20 text-pb-green hover:bg-pb-green/5"
                  }`}
                >
                  {formatTime(slot)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {appointmentError && (
        <p role="alert" className="mt-5 text-sm text-red-600">
          {appointmentError}
        </p>
      )}

      <button
        type="button"
        onClick={() => void handleCreateAppointment()}
        disabled={!selectedSlot || creating || loadingSlots}
        className="mt-8 w-full rounded-lg bg-pb-green px-6 py-3 font-semibold text-white transition hover:bg-pb-green-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {creating ? "Confirmando agendamento..." : "Confirmar agendamento"}
      </button>
    </div>
  );
}
