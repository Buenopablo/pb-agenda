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
        ServiceResponse: {
          type: "object",
          required: ["id", "name", "description", "price", "durationMinutes"],
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            description: { type: "string", nullable: true },
            price: { type: "string", example: "250.00" },
            durationMinutes: { type: "integer", example: 120 },
          },
        },
        CustomerCreatedResponse: {
          type: "object",
          required: ["id", "name", "email"],
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", example: "João da Silva" },
            email: { type: "string", format: "email", example: "joao@email.com" },
          },
        },
        CustomerLookupResponse: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", format: "uuid" },
          },
        },
        AppointmentResponse: {
          type: "object",
          required: ["id", "scheduledAt", "status"],
          properties: {
            id: { type: "string", format: "uuid" },
            scheduledAt: { type: "string", format: "date-time" },
            status: {
              type: "string",
              enum: ["pending", "confirmed", "cancelled", "completed"],
            },
          },
        },
        AppointmentLookupResponse: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", format: "uuid" },
          },
        },
        PaymentResponse: {
          type: "object",
          required: ["id", "amount", "pixCode", "status", "simulated"],
          properties: {
            id: { type: "string", format: "uuid" },
            amount: { type: "string", example: "250.00" },
            pixCode: { type: "string", nullable: true },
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
            },
            simulated: { type: "boolean" },
          },
        },
        PaymentLookupResponse: {
          type: "object",
          required: ["id", "status"],
          properties: {
            id: { type: "string", format: "uuid" },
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
            },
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
