import { useEffect, useState } from "react";
import { ServiceCard } from "./components/services/service-card";
import { getServices } from "./services/service-api";
import type { Service } from "./types/service";
import { CustomerForm } from "./components/customers/customer-form";
import { createCustomer } from "./services/customer-api";
import type { CreateCustomerInput, Customer } from "./types/customer";
import { AppointmentScheduler } from "./components/appointments/appointment-scheduler";

function App() {
  const [services, setServices] = useState<Service[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerError, setCustomerError] = useState("");

  useEffect(() => {
    async function loadServices() {
      try {
        const data = await getServices();
        setServices(data);
      } catch {
        setError("Não foi possível carregar os serviços. Tente novamente.");
      } finally {
        setLoading(false);
      }
    }

    void loadServices();
  }, []);

  function handleSelectService(service: Service) {
    setSelectedService(service);
  }

  function handleChangeService() {
    setSelectedService(null);
  }

  function handleNewAppointment() {
    setCustomer(null);
    setCustomerError("");
    setSelectedService(null);
  }

  const formattedPrice = selectedService
    ? new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(Number(selectedService.price))
    : "";

  async function handleCreateCustomer(data: CreateCustomerInput) {
    setCustomerLoading(true);
    setCustomerError("");

    try {
      const createdCustomer = await createCustomer(data);
      setCustomer(createdCustomer);
    } catch (error) {
      setCustomerError(
        error instanceof Error
          ? error.message
          : "Não foi possível cadastrar seus dados.",
      );
    } finally {
      setCustomerLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-pb-background">
      <header className="border-b border-pb-green/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <a href="#" className="flex items-center gap-3">
            <img
              src="/logo-pb.png"
              alt="PB Higienização"
              className="h-12 w-auto"
            />
            <span className="font-bold text-pb-green">PB Agenda</span>
          </a>

          <a
            href="#servicos"
            className="rounded-lg bg-pb-green px-5 py-3 font-semibold text-white transition hover:bg-pb-green-dark"
          >
            Agendar serviço
          </a>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-20 md:grid-cols-2 md:items-center">
        <div>
          <span className="font-semibold uppercase tracking-widest text-pb-gold">
            Cuidado e limpeza profissional
          </span>

          <h1 className="mt-4 text-4xl font-bold leading-tight text-pb-green md:text-5xl">
            Seu estofado limpo, renovado e cuidado.
          </h1>

          <p className="mt-6 text-lg leading-relaxed text-pb-text/70">
            Agende online a higienização dos seus estofados de forma simples,
            rápida e segura.
          </p>

          <a
            href="#servicos"
            className="mt-8 inline-block rounded-lg bg-pb-green px-7 py-3 font-semibold text-white transition hover:bg-pb-green-dark"
          >
            Conhecer serviços
          </a>
        </div>

        <div className="flex min-h-72 items-center justify-center rounded-3xl bg-pb-green/5 p-8">
          <img
            src="/logo-pb.png"
            alt="PB Higienização de Estofados"
            className="max-h-56 w-auto object-contain"
          />
        </div>
      </section>

      <section id="servicos" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 text-center">
            <span className="font-semibold uppercase tracking-widest text-pb-gold">
              Nossos serviços
            </span>

            <h2 className="mt-3 text-3xl font-bold text-pb-green">
              Escolha o serviço ideal
            </h2>

            <p className="mt-3 text-pb-text/70">
              Confira nossas opções e encontre o melhor cuidado para seu
              estofado.
            </p>
          </div>

          {loading && (
            <p className="text-center text-pb-text/70">
              Carregando serviços...
            </p>
          )}

          {error && <p className="text-center text-red-600">{error}</p>}

          {!loading && !error && services.length === 0 && (
            <p className="text-center text-pb-text/70">
              Nenhum serviço disponível no momento.
            </p>
          )}

          {!loading && !error && services.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  onSelect={handleSelectService}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {selectedService && (
        <section
          id="servico-selecionado"
          className="mx-auto max-w-6xl px-6 py-16"
          aria-live="polite"
        >
          <div className="rounded-2xl border border-pb-green/10 bg-white p-6 shadow-sm md:p-8">
            <span className="font-semibold uppercase tracking-widest text-pb-gold">
              Serviço selecionado
            </span>

            <h2 className="mt-3 text-2xl font-bold text-pb-green">
              {selectedService.name}
            </h2>

            <p className="mt-3 text-pb-text/70">
              {selectedService.description ||
                "Serviço de higienização de estofados."}
            </p>

            <div className="mb-6 mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-pb-green/10 pt-5">
              <div>
                <p className="text-sm text-pb-text/50">Valor do serviço</p>
                <p className="text-2xl font-bold text-pb-green">
                  {formattedPrice}
                </p>
              </div>

              <div>
                <p className="text-sm text-pb-text/50">Duração estimada</p>
                <p className="font-semibold text-pb-green">
                  {selectedService.durationMinutes} minutos
                </p>
              </div>
            </div>
            {customer ? (
              <div className="mt-8">
                <div className="rounded-xl bg-pb-green/5 p-5">
                  <p className="font-semibold text-pb-green">
                    Dados cadastrados com sucesso!
                  </p>

                  <p className="mt-2 text-sm text-pb-text/70">
                    Cliente: {customer.name}
                  </p>

                  <p className="text-sm text-pb-text/70">
                    E-mail: {customer.email}
                  </p>
                </div>

                <AppointmentScheduler
                  customer={customer}
                  service={selectedService}
                  onNewAppointment={handleNewAppointment}
                />
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleChangeService}
                  className="rounded-lg border border-pb-green px-6 py-3 font-semibold text-pb-green transition hover:bg-pb-green/5"
                >
                  Escolher outro serviço
                </button>

                <CustomerForm
                  onSubmit={handleCreateCustomer}
                  loading={customerLoading}
                  error={customerError}
                />
              </>
            )}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-6 py-20 text-center">
        <h2 className="text-3xl font-bold text-pb-green">
          Agende sem complicação
        </h2>

        <p className="mx-auto mt-4 max-w-xl text-pb-text/70">
          Escolha o serviço, informe seus dados e avance para o agendamento.
        </p>

        <a
          href="#servicos"
          className="mt-7 inline-block rounded-lg bg-pb-gold px-7 py-3 font-semibold text-white transition hover:opacity-90"
        >
          Começar agendamento
        </a>
      </section>

      <footer className="bg-pb-green px-6 py-8 text-center text-sm text-white/80">
        © {new Date().getFullYear()} PB Higienização de Estofados. Todos os
        direitos reservados.
      </footer>
    </main>
  );
}

export default App;
