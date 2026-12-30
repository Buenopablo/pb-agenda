import type { Service } from "../../types/service";

interface ServiceCardProps {
  service: Service;
  onSelect: (service: Service) => void;
}

export function ServiceCard({ service, onSelect }: ServiceCardProps) {
  const formattedPrice = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(service.price));

  const image = service.name.toLowerCase().includes("colchão")
    ? "/images/pb-higienizacao-colchao.png"
    : "/images/pb-higienizacao-sofa.png";

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-pb-green/10 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <img
        src={image}
        alt={`Serviço de ${service.name}`}
        className="h-52 w-full object-cover"
      />

      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-xl font-bold text-pb-green">{service.name}</h3>

        <p className="mt-3 min-h-12 leading-relaxed text-pb-text/70">
          {service.description || "Serviço de higienização de estofados."}
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-pb-green/10 pt-5">
          <div>
            <p className="text-sm text-pb-text/50">A partir de</p>
            <p className="text-xl font-bold text-pb-green">{formattedPrice}</p>
          </div>

          <span className="text-sm text-pb-text/60">
            {service.durationMinutes} min
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(service)}
          className="mt-6 w-full rounded-lg bg-pb-green px-5 py-3 font-semibold text-white transition hover:bg-pb-green-dark"
        >
          Escolher serviço
        </button>
      </div>
    </article>
  );
}
