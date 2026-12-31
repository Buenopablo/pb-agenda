import { useEffect, useState } from "react";
import type { Customer } from "../../types/customer";
import type { Service } from "../../types/service";
import type { Appointment } from "../../types/appointment";
import {
  createAppointment,
  getAppointmentAvailability,
} from "../../services/appointment-api";

import type { Payment } from "../../types/payment";
import { createPayment, syncPaymentStatus } from "../../services/payment-api";

interface AppointmentSchedulerProps {
  customer: Customer;
  service: Service;
  onNewAppointment: () => void;
}

function getBusinessDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

function filterAvailableSlots(slots: string[], date: string): string[] {
  if (date !== getBusinessDate()) {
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
  const [payment, setPayment] = useState<Payment | null>(null);
  const [paymentError, setPaymentError] = useState("");
  const [recoveringPayment, setRecoveringPayment] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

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

    const selectedDate = new Date(`${value}T12:00:00Z`);

    if (selectedDate.getUTCDay() === 0) {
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
    setPaymentError("");
    setPayment(null);

    try {
      const createdAppointment = await createAppointment({
        customerId: customer.id,
        serviceId: service.id,
        scheduledAt: selectedSlot,
      });

      setAppointment(createdAppointment);

      try {
        const createdPayment = await createPayment(createdAppointment.id);
        setPayment(createdPayment);
      } catch {
        setPaymentError(
          "Não foi possível confirmar o resultado da solicitação de pagamento. Tente recuperar o pagamento deste agendamento.",
        );
      }
    } catch (error) {
      setAppointmentError(
        error instanceof Error
          ? error.message
          : "Não foi possível confirmar o agendamento.",
      );

      try {
        const slots = await getAppointmentAvailability(date, service.id);
        const filteredSlots = filterAvailableSlots(slots, date);

        setAvailableSlots(filteredSlots);

        if (!filteredSlots.includes(selectedSlot)) {
          setSelectedSlot("");
        }
      } catch {
        // Preserva a mensagem original do erro.
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleRecoverPayment() {
    if (!appointment || recoveringPayment || creating) return;

    setRecoveringPayment(true);
    setPaymentError("");

    try {
      const recoveredPayment = await createPayment(appointment.id);
      setPayment(recoveredPayment);
    } catch {
      setPaymentError(
        "Ainda não foi possível confirmar o resultado da solicitação de pagamento. Tente novamente mais tarde.",
      );
    } finally {
      setRecoveringPayment(false);
    }
  }

  async function handleCheckPayment() {
    if (!payment) return;

    setCheckingPayment(true);
    setPaymentError("");

    try {
      const updatedPayment = await syncPaymentStatus(payment.id);

      // Evita regredir visualmente de aprovado para pendente.
      setPayment((current) => {
        if (current?.status === "approved") {
          return current;
        }

        return updatedPayment;
      });
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : "Não foi possível consultar o pagamento.",
      );
    } finally {
      setCheckingPayment(false);
    }
  }

  async function handleCopyPixCode() {
    if (!payment?.pixCode) return;

    try {
      await navigator.clipboard.writeText(payment.pixCode);
      setCopySuccess(true);

      window.setTimeout(() => setCopySuccess(false), 2500);
    } catch {
      setPaymentError("Não foi possível copiar o código Pix.");
    }
  }

  function formatPaymentStatus(status: Payment["status"]): string {
    const labels: Record<Payment["status"], string> = {
      creating: "Preparando pagamento",
      unknown: "Não foi possível confirmar o status",
      pending: "Aguardando pagamento",
      approved: "Pagamento aprovado",
      declined: "Pagamento recusado",
      cancelled: "Pagamento cancelado",
      failed: "Falha no pagamento",
    };

    return labels[status];
  }

  function getPaymentMessage(payment: Payment): string {
    if (payment.status === "pending") {
      return payment.pixCode
        ? "Depois de pagar com o código acima, verifique a confirmação nesta tela."
        : "O código Pix ainda não está disponível. Aguarde antes de tentar pagar.";
    }

    const messages: Record<Payment["status"], string> = {
      creating:
        "A solicitação está sendo preparada. O resultado ainda não foi confirmado.",
      unknown:
        "Não foi possível confirmar o resultado da solicitação. Este estado não confirma aprovação nem recusa.",
      pending: "O pagamento aguarda confirmação.",
      approved: "Pagamento confirmado.",
      declined:
        "O pagamento foi recusado. Esta tentativa não pode ser retomada automaticamente.",
      cancelled:
        "O pagamento foi cancelado. Esta tentativa não pode ser retomada automaticamente.",
      failed:
        "Houve uma falha definitiva nesta tentativa de pagamento.",
    };

    return messages[payment.status];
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
        <div className="mt-6 rounded-xl border border-pb-green/20 bg-white p-5">
          <h4 className="text-lg font-bold text-pb-green">Pagamento via Pix</h4>

          {payment ? (
            <>
              <p className="mt-3 text-sm text-pb-text/70">
                Valor:
                <strong className="ml-2 text-pb-text">
                  {Number(payment.amount).toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </strong>
              </p>

              <p className="mt-2 text-sm text-pb-text/70">
                Status: <strong>{formatPaymentStatus(payment.status)}</strong>
              </p>

              <p className="mt-2 text-sm text-pb-text/70">
                {getPaymentMessage(payment)}
              </p>

              {payment.simulated && (
                <p className="mt-2 text-xs text-amber-700">
                  Pagamento em ambiente de simulação.
                </p>
              )}

              {payment.pixCode && (
                <div className="mt-4">
                  <label className="block text-sm font-semibold text-pb-text">
                    Código Pix copia e cola
                  </label>

                  <textarea
                    readOnly
                    value={payment.pixCode}
                    rows={4}
                    className="mt-2 w-full rounded-lg border border-pb-green/20 bg-pb-green/5 p-3 text-xs text-pb-text"
                  />

                  <button
                    type="button"
                    onClick={handleCopyPixCode}
                    className="mt-3 w-full rounded-lg border border-pb-green px-4 py-3 font-semibold text-pb-green transition hover:bg-pb-green/5"
                  >
                    {copySuccess ? "Código copiado!" : "Copiar código Pix"}
                  </button>
                </div>
              )}

              {!payment.pixCode && (
                <p className="mt-3 text-sm text-pb-text/70">
                  O código Pix não está disponível para este pagamento.
                </p>
              )}

              {payment.status === "pending" && (
                <button
                  type="button"
                  onClick={handleCheckPayment}
                  disabled={checkingPayment}
                  className="mt-3 w-full rounded-lg bg-pb-green px-4 py-3 font-semibold text-white transition hover:bg-pb-green-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {checkingPayment ? "Consultando..." : "Verificar pagamento"}
                </button>
              )}
            </>
          ) : (
            <>
              <p className="mt-3 text-sm text-pb-text/70">
                O agendamento foi registrado, mas não foi possível confirmar o
                resultado da solicitação de pagamento.
              </p>
              <button
                type="button"
                onClick={handleRecoverPayment}
                disabled={creating || recoveringPayment}
                className="mt-3 w-full rounded-lg bg-pb-green px-4 py-3 font-semibold text-white transition hover:bg-pb-green-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating
                  ? "Solicitando pagamento..."
                  : recoveringPayment
                    ? "Recuperando pagamento..."
                    : "Tentar recuperar pagamento"}
              </button>
            </>
          )}

          {paymentError && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {paymentError}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onNewAppointment}
          disabled={creating || recoveringPayment}
          className="mt-6 w-full rounded-lg bg-pb-green px-6 py-3 font-semibold text-white transition hover:bg-pb-green-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {creating || recoveringPayment
            ? "Aguarde a solicitação de pagamento..."
            : "Fazer novo agendamento"}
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
          min={getBusinessDate()}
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
