import swaggerJsdoc from "swagger-jsdoc";

const swaggerOptions: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "PB Agenda API",
      version: "1.0.0",
      description:
        "Documentação da API da plataforma PB Agenda, incluindo serviços, clientes, agendamentos e pagamentos via Pix.",
    },
    servers: [
      {
        url: "http://localhost:3000",
        description: "Ambiente local",
      },
    ],
    tags: [
      {
        name: "Health",
        description: "Verificação de disponibilidade da API",
      },
      {
        name: "Services",
        description: "Gerenciamento de serviços",
      },
      {
        name: "Customers",
        description: "Gerenciamento de clientes",
      },
      {
        name: "Appointments",
        description: "Gerenciamento de agendamentos e disponibilidade",
      },
      {
        name: "Payments",
        description: "Operações de pagamento via Pix",
      },
    ],
    components: {
      schemas: {
        Service: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: {
              type: "string",
              example: "Higienização de sofá",
            },
            description: {
              type: "string",
              nullable: true,
              example: "Higienização completa de sofá",
            },
            price: { type: "string", example: "250.00" },
            durationMinutes: { type: "integer", example: 120 },
            active: { type: "boolean", example: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        CreateServiceInput: {
          type: "object",
          required: ["name", "price", "durationMinutes"],
          properties: {
            name: {
              type: "string",
              minLength: 3,
              maxLength: 120,
              example: "Higienização de sofá",
            },
            description: {
              type: "string",
              nullable: true,
              example: "Higienização completa de sofá",
            },
            price: {
              type: "number",
              exclusiveMinimum: 0,
              example: 250,
            },
            durationMinutes: {
              type: "integer",
              minimum: 1,
              example: 120,
            },
          },
        },
        Customer: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", example: "João da Silva" },
            email: {
              type: "string",
              format: "email",
              example: "joao@email.com",
            },
            phone: { type: "string", example: "48999999999" },
            street: { type: "string", nullable: true },
            number: { type: "string", nullable: true },
            complement: { type: "string", nullable: true },
            neighborhood: { type: "string", nullable: true },
            city: { type: "string", nullable: true },
            state: { type: "string", nullable: true },
            zipCode: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        CreateCustomerInput: {
          type: "object",
          required: [
            "name",
            "email",
            "phone",
            "street",
            "number",
            "neighborhood",
            "city",
            "state",
            "zipCode",
          ],
          properties: {
            name: {
              type: "string",
              minLength: 3,
              maxLength: 120,
              example: "João da Silva",
            },
            email: {
              type: "string",
              format: "email",
              maxLength: 150,
              example: "joao@email.com",
            },
            phone: {
              type: "string",
              minLength: 8,
              maxLength: 20,
              example: "48999999999",
            },
            street: {
              type: "string",
              minLength: 1,
              maxLength: 150,
              example: "Rua das Flores",
            },
            number: {
              type: "string",
              minLength: 1,
              maxLength: 20,
              example: "123",
            },
            complement: {
              type: "string",
              nullable: true,
              maxLength: 100,
              example: "Apartamento 202",
            },
            neighborhood: {
              type: "string",
              minLength: 1,
              maxLength: 100,
              example: "Centro",
            },
            city: {
              type: "string",
              minLength: 1,
              maxLength: 100,
              example: "Florianópolis",
            },
            state: {
              type: "string",
              minLength: 2,
              maxLength: 2,
              example: "SC",
            },
            zipCode: {
              type: "string",
              minLength: 8,
              maxLength: 9,
              example: "88010000",
            },
          },
        },
        CreateAppointmentInput: {
          type: "object",
          required: ["customerId", "serviceId", "scheduledAt"],
          properties: {
            customerId: {
              type: "string",
              format: "uuid",
              example: "550e8400-e29b-41d4-a716-446655440000",
            },
            serviceId: {
              type: "string",
              format: "uuid",
              example: "650e8400-e29b-41d4-a716-446655440000",
            },
            scheduledAt: {
              type: "string",
              format: "date-time",
              example: "2027-01-11T11:00:00-03:00",
            },
          },
        },
        Appointment: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            scheduledAt: { type: "string", format: "date-time" },
            price: { type: "string", example: "250.00" },
            status: {
              type: "string",
              enum: ["pending", "confirmed", "cancelled", "completed"],
              example: "pending",
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            customer: {
              $ref: "#/components/schemas/Customer",
            },
            service: {
              $ref: "#/components/schemas/Service",
            },
          },
        },
        CreatePaymentInput: {
          type: "object",
          required: ["appointmentId"],
          properties: {
            appointmentId: {
              type: "string",
              format: "uuid",
              example: "550e8400-e29b-41d4-a716-446655440000",
            },
          },
        },
        Payment: {
          type: "object",
          properties: {
            id: {
              type: "string",
              format: "uuid",
            },
            appointment: {
              $ref: "#/components/schemas/Appointment",
            },
            amount: {
              type: "string",
              example: "250.00",
            },
            gatewayPaymentId: {
              type: "string",
              nullable: true,
              example: "pix_123456",
            },
            reference: {
              type: "string",
              example: "PB-AGENDA-550e8400-e29b-41d4-a716-446655440000",
            },
            pixCode: {
              type: "string",
              nullable: true,
              example: "00020126580014BR.GOV.BCB.PIX...",
            },
            status: {
              type: "string",
              enum: [
                "creating",
                "unknown",
                "pending",
                "approved",
                "declined",
                "cancelled",
                "failed",
              ],
              example: "pending",
            },
            gatewayStatus: {
              type: "string",
              nullable: true,
              enum: ["pending", "approved", "declined", "cancelled", "failed"],
            },
            simulated: {
              type: "boolean",
              example: true,
            },
            createdAt: {
              type: "string",
              format: "date-time",
            },
            updatedAt: {
              type: "string",
              format: "date-time",
            },
          },
        },
        AvailabilityResponse: {
          type: "array",
          items: {
            type: "string",
            format: "date-time",
            example: "2027-01-11T11:00:00.000Z",
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            message: {
              type: "string",
              example: "Service not found",
            },
          },
        },
      },
    },
  },
  apis: ["./src/modules/**/routes/*.ts", "./src/app.ts"],
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);
