import { useState, type FormEvent } from "react";
import type { CreateCustomerInput } from "../../types/customer";

interface CustomerFormProps {
  onSubmit: (data: CreateCustomerInput) => Promise<void>;
  loading: boolean;
  error: string;
}

export function CustomerForm({ onSubmit, loading, error }: CustomerFormProps) {
  const [formData, setFormData] = useState<CreateCustomerInput>({
    name: "",
    email: "",
    phone: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    zipCode: "",
  });

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    await onSubmit(formData);
  }

  const inputClass =
    "w-full rounded-lg border border-pb-green/20 px-4 py-3 outline-none transition focus:border-pb-green focus:ring-2 focus:ring-pb-green/10";

  return (
    <form onSubmit={handleSubmit} className="mt-8">
      <div className="border-t border-pb-green/10 pt-6">
        <h3 className="text-xl font-bold text-pb-green">Seus dados</h3>

        <p className="mt-2 text-sm text-pb-text/60">
          Informe seus dados para continuar com o agendamento.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <label className="md:col-span-2">
            <span className="mb-2 block text-sm font-semibold">
              Nome completo *
            </span>
            <input
              className={inputClass}
              name="name"
              value={formData.name}
              onChange={handleChange}
              minLength={3}
              maxLength={120}
              required
              placeholder="Seu nome completo"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">E-mail *</span>
            <input
              className={inputClass}
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              maxLength={150}
              required
              placeholder="seu@email.com"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">Telefone *</span>
            <input
              className={inputClass}
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              minLength={8}
              maxLength={20}
              required
              placeholder="(48) 99999-9999"
            />
          </label>
        </div>

        <h4 className="mt-8 font-semibold text-pb-green">Endereço *</h4>

        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <label className="md:col-span-2">
            <span className="mb-2 block text-sm font-semibold">Rua</span>
            <input
              className={inputClass}
              name="street"
              value={formData.street}
              onChange={handleChange}
              maxLength={150}
              required
              placeholder="Nome da rua"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">Número</span>
            <input
              className={inputClass}
              name="number"
              value={formData.number}
              onChange={handleChange}
              maxLength={20}
              required
              placeholder="Número"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">
              Complemento
            </span>
            <input
              className={inputClass}
              name="complement"
              value={formData.complement}
              onChange={handleChange}
              maxLength={100}
              placeholder="Apartamento, bloco..."
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">Bairro</span>
            <input
              className={inputClass}
              name="neighborhood"
              value={formData.neighborhood}
              onChange={handleChange}
              maxLength={100}
              required
              placeholder="Bairro"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">Cidade</span>
            <input
              className={inputClass}
              name="city"
              value={formData.city}
              onChange={handleChange}
              maxLength={100}
              required
              placeholder="Cidade"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">Estado</span>
            <input
              className={inputClass}
              name="state"
              value={formData.state}
              onChange={handleChange}
              maxLength={2}
              required
              placeholder="SC"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-semibold">CEP</span>
            <input
              className={inputClass}
              name="zipCode"
              value={formData.zipCode}
              onChange={handleChange}
              maxLength={9}
              required
              placeholder="00000-000"
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-8 w-full rounded-lg bg-pb-green px-6 py-3 font-semibold text-white transition hover:bg-pb-green-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Salvando dados..." : "Continuar"}
        </button>
      </div>
    </form>
  );
}
