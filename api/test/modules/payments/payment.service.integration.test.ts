import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import { TestDataSource } from "../../database/test-data-source.js";
import { Customer } from "../../../src/modules/customers/entities/customer.entity.js";
import { Service } from "../../../src/modules/services/entities/service.entity.js";
import {
  Appointment,
  AppointmentStatus,
} from "../../../src/modules/appointments/entities/appointment.entity.js";
import {
  gatewayPaymentStatuses,
  Payment,
  PaymentStatus,
} from "../../../src/modules/payments/entities/payment.entity.js";
import { PaymentService } from "../../../src/modules/payments/services/payment.service.js";
import { AddPaymentIntentStates1798736526419 } from "../../../src/database/migrations/1798736526419-AddPaymentIntentStates.js";
import type {
  CreatePixResponse,
  CreatePixRequest,
  GetPixResponse,
} from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";
import {
  GatewayRequestNotStartedError,
  InvalidPixResponseError,
} from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";
import { randomUUID } from "node:crypto";
import type { QueryRunner } from "typeorm";

const legacyPaymentStatuses = ["pending", "approved", "declined", "cancelled"];

async function createLegacyPaymentSchema(
  queryRunner: QueryRunner,
  schema: string,
): Promise<void> {
  await queryRunner.query(`CREATE SCHEMA "${schema}"`);
  await queryRunner.query(`SET LOCAL search_path TO "${schema}", public`);
  await queryRunner.query(
    `CREATE TYPE "payments_status_enum" AS ENUM('pending', 'approved', 'declined', 'cancelled')`,
  );
  await queryRunner.query(
    `CREATE TABLE "payments" (
      "id" integer PRIMARY KEY,
      "gateway_payment_id" character varying(100) NOT NULL,
      "status" "payments_status_enum" NOT NULL DEFAULT 'pending'
    )`,
  );

  for (const [index, status] of legacyPaymentStatuses.entries()) {
    await queryRunner.query(
      `INSERT INTO "payments" ("id", "gateway_payment_id", "status")
       VALUES ($1, $2, $3::"payments_status_enum")`,
      [index + 1, `gateway-${index + 1}`, status],
    );
  }
}

async function expectMigratedPaymentSchemaUnchanged(
  queryRunner: QueryRunner,
  schema: string,
  expectedPayments = legacyPaymentStatuses.map((status, index) => ({
    id: index + 1,
    status,
    gateway_status: status,
    gateway_payment_id: `gateway-${index + 1}`,
  })),
): Promise<void> {
  const columns = await queryRunner.query(
    `SELECT "column_name", "is_nullable", "udt_name"
     FROM information_schema.columns
     WHERE "table_schema" = $1 AND "table_name" = 'payments'
       AND "column_name" IN ('status', 'gateway_status', 'gateway_payment_id')
     ORDER BY "column_name"`,
    [schema],
  );

  expect(columns).toEqual([
    {
      column_name: "gateway_payment_id",
      is_nullable: "YES",
      udt_name: "varchar",
    },
    {
      column_name: "gateway_status",
      is_nullable: "YES",
      udt_name: "payments_gateway_status_enum",
    },
    {
      column_name: "status",
      is_nullable: "NO",
      udt_name: "payments_status_enum",
    },
  ]);

  const internalStatuses = await queryRunner.query(
    `SELECT e."enumlabel"
     FROM pg_enum e
     JOIN pg_type t ON t."oid" = e."enumtypid"
     JOIN pg_namespace n ON n."oid" = t."typnamespace"
     WHERE n."nspname" = $1 AND t."typname" = 'payments_status_enum'
     ORDER BY e."enumsortorder"`,
    [schema],
  );
  expect(internalStatuses.map(({ enumlabel }: { enumlabel: string }) => enumlabel)).toEqual([
    "pending",
    "approved",
    "declined",
    "cancelled",
    "creating",
    "unknown",
    "failed",
  ]);

  const paymentRows = await queryRunner.query(
    `SELECT "id", "status"::text AS "status",
            "gateway_status"::text AS "gateway_status", "gateway_payment_id"
     FROM "payments" ORDER BY "id"`,
  );
  expect(paymentRows).toEqual(expectedPayments);

  const renamedEnum = await queryRunner.query(
    `SELECT 1 FROM pg_type t
     JOIN pg_namespace n ON n."oid" = t."typnamespace"
     WHERE n."nspname" = $1 AND t."typname" = 'payments_status_enum_new'`,
    [schema],
  );
  expect(renamedEnum).toHaveLength(0);
}

function createPixResponse(
  overrides: Partial<CreatePixResponse> = {},
): CreatePixResponse {
  return {
    id: "gateway-payment-123",
    amount: 250,
    currency: "BRL",
    reference: "PB-AGENDA-TEST",
    type: "pix",
    status: "pending",
    environment: "staging",
    simulated: true,
    created_at: new Date().toISOString(),
    pix_code: "000201-test-pix-code",
    ...overrides,
  };
}

function createGateway(initialResponse = createPixResponse()) {
  return {
    createPix: jest.fn(
      async (data: CreatePixRequest): Promise<CreatePixResponse> => ({
        ...initialResponse,
        reference: data.reference,
      }),
    ),
    getPix: jest.fn(
      async (_id: string): Promise<GetPixResponse> => initialResponse,
    ),
  };
}

describe("PaymentService integration", () => {
  let appointment: Appointment;

  beforeAll(async () => {
    await TestDataSource.initialize();
    await TestDataSource.runMigrations();
  });

  beforeEach(async () => {
    await TestDataSource.query(
      `TRUNCATE TABLE "payments", "appointments", "customers", "services"
       RESTART IDENTITY CASCADE`,
    );

    const customerRepository = TestDataSource.getRepository(Customer);
    const serviceRepository = TestDataSource.getRepository(Service);
    const appointmentRepository = TestDataSource.getRepository(Appointment);

    const customer = await customerRepository.save(
      customerRepository.create({
        name: "Cliente de Teste",
        email: "cliente.teste@example.com",
        phone: "48999999999",
      }),
    );

    const service = await serviceRepository.save(
      serviceRepository.create({
        name: "Higienização de sofá",
        description: "Serviço utilizado nos testes de integração",
        price: "250.00",
        durationMinutes: 120,
        active: true,
      }),
    );

    appointment = await appointmentRepository.save(
      appointmentRepository.create({
        customer,
        service,
        scheduledAt: new Date("2027-01-15T14:00:00.000Z"),
        price: "250.00",
      }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (TestDataSource.isInitialized) {
      await TestDataSource.destroy();
    }
  });

  it("creates and persists a payment through the gateway", async () => {
    const gatewayResponse = createPixResponse();
    const gateway = createGateway(gatewayResponse);
    const paymentService = new PaymentService(TestDataSource, gateway);

    const result = await paymentService.create(appointment.id);
    const payment = result.payment;

    expect(result.created).toBe(true);
    expect(gateway.createPix).toHaveBeenCalledTimes(1);
    expect(gateway.createPix).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 250,
        currency: "BRL",
        method: "pix",
        description: `Pagamento do agendamento ${appointment.id}`,
      }),
    );

    const request = gateway.createPix.mock.calls[0][0];

    expect(request.reference).toMatch(/^PB-AGENDA-/);

    const savedPayment = await TestDataSource.getRepository(Payment).findOne({
      where: { id: payment.id },
      relations: { appointment: true },
    });

    expect(savedPayment).not.toBeNull();
    expect(savedPayment?.appointment.id).toBe(appointment.id);
    expect(savedPayment?.amount).toBe("250.00");
    expect(savedPayment?.gatewayPaymentId).toBe(gatewayResponse.id);
    expect(savedPayment?.reference).toBe(request.reference);
    expect(savedPayment?.pixCode).toBe(gatewayResponse.pix_code);
    expect(savedPayment?.status).toBe(PaymentStatus.PENDING);
    expect(savedPayment?.simulated).toBe(true);
  });

  it.each([
    AppointmentStatus.CANCELLED,
    AppointmentStatus.COMPLETED,
  ] as const)(
    "rejects payment creation for an appointment with status %s",
    async (status) => {
      const appointmentRepository = TestDataSource.getRepository(Appointment);
      await appointmentRepository.update(appointment.id, { status });
      const gateway = createGateway();
      const paymentService = new PaymentService(TestDataSource, gateway);

      await expect(paymentService.create(appointment.id)).rejects.toThrow(
        "Appointment is not available for payment",
      );

      expect(gateway.createPix).not.toHaveBeenCalled();
      expect(await TestDataSource.getRepository(Payment).count()).toBe(0);
      expect(
        (await appointmentRepository.findOneBy({ id: appointment.id }))?.status,
      ).toBe(status);
    },
  );

  it("returns an existing payment for a cancelled appointment without calling the gateway again", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);
    const original = await paymentService.create(appointment.id);
    await TestDataSource.getRepository(Appointment).update(appointment.id, {
      status: AppointmentStatus.CANCELLED,
    });

    const repeated = await paymentService.create(appointment.id);

    expect(repeated.created).toBe(false);
    expect(repeated.payment.id).toBe(original.payment.id);
    expect(gateway.createPix).toHaveBeenCalledTimes(1);
    expect(await TestDataSource.getRepository(Payment).count()).toBe(1);
  });

  it("persists a creating intent before calling createPix", async () => {
    const gateway = createGateway();
    gateway.createPix.mockImplementation(async (request) => {
      const intent = await TestDataSource.getRepository(Payment).findOne({
        where: { appointment: { id: appointment.id } },
      });

      expect(intent).toMatchObject({
        status: PaymentStatus.CREATING,
        gatewayStatus: null,
        gatewayPaymentId: null,
        pixCode: null,
        reference: request.reference,
      });

      return createPixResponse({ reference: request.reference });
    });

    const paymentService = new PaymentService(TestDataSource, gateway);
    const result = await paymentService.create(appointment.id);

    expect(result.payment.status).toBe(PaymentStatus.PENDING);
    expect(gateway.createPix).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      gatewayStatus: "pending",
      paymentStatus: PaymentStatus.PENDING,
      appointmentStatus: AppointmentStatus.PENDING,
    },
    {
      gatewayStatus: "approved",
      paymentStatus: PaymentStatus.APPROVED,
      appointmentStatus: AppointmentStatus.CONFIRMED,
    },
    {
      gatewayStatus: "declined",
      paymentStatus: PaymentStatus.DECLINED,
      appointmentStatus: AppointmentStatus.CANCELLED,
    },
    {
      gatewayStatus: "cancelled",
      paymentStatus: PaymentStatus.CANCELLED,
      appointmentStatus: AppointmentStatus.CANCELLED,
    },
    {
      gatewayStatus: "failed",
      paymentStatus: PaymentStatus.FAILED,
      appointmentStatus: AppointmentStatus.CANCELLED,
    },
  ] as const)(
    "persists gateway status $gatewayStatus with the matching appointment state",
    async ({ gatewayStatus, paymentStatus, appointmentStatus }) => {
      const gateway = createGateway(
        createPixResponse({ status: gatewayStatus }),
      );
      const paymentService = new PaymentService(TestDataSource, gateway);

      const result = await paymentService.create(appointment.id);
      const savedAppointment = await TestDataSource.getRepository(
        Appointment,
      ).findOneBy({ id: appointment.id });

      expect(result.payment.status).toBe(paymentStatus);
      expect(result.payment.gatewayStatus).toBe(gatewayStatus);
      expect(result.payment.gatewayPaymentId).toBe("gateway-payment-123");
      expect(savedAppointment?.status).toBe(appointmentStatus);
    },
  );

  it.each([
    {
      gatewayStatus: "pending",
      paymentStatus: PaymentStatus.PENDING,
      appointmentStatus: AppointmentStatus.PENDING,
    },
    {
      gatewayStatus: "approved",
      paymentStatus: PaymentStatus.APPROVED,
      appointmentStatus: AppointmentStatus.CONFIRMED,
    },
    {
      gatewayStatus: "declined",
      paymentStatus: PaymentStatus.DECLINED,
      appointmentStatus: AppointmentStatus.CANCELLED,
    },
    {
      gatewayStatus: "cancelled",
      paymentStatus: PaymentStatus.CANCELLED,
      appointmentStatus: AppointmentStatus.CANCELLED,
    },
    {
      gatewayStatus: "failed",
      paymentStatus: PaymentStatus.FAILED,
      appointmentStatus: AppointmentStatus.CANCELLED,
    },
  ] as const)(
    "synchronizes gateway status $gatewayStatus to Payment and Appointment atomically",
    async ({ gatewayStatus, paymentStatus, appointmentStatus }) => {
      const gateway = createGateway();
      const paymentService = new PaymentService(TestDataSource, gateway);
      const payment = (await paymentService.create(appointment.id)).payment;

      gateway.getPix.mockResolvedValue(
        createPixResponse({
          id: payment.gatewayPaymentId ?? "missing-gateway-id",
          reference: payment.reference,
          status: gatewayStatus,
        }),
      );

      const synchronizedPayment = await paymentService.syncStatus(payment.id);
      const savedAppointment = await TestDataSource.getRepository(
        Appointment,
      ).findOneBy({ id: appointment.id });

      expect(synchronizedPayment?.status).toBe(paymentStatus);
      expect(synchronizedPayment?.gatewayStatus).toBe(gatewayStatus);
      expect(savedAppointment?.status).toBe(appointmentStatus);
    },
  );

  it.each([
    ["timeout", new Error("Gateway timeout")],
    ["network failure", new Error("Connection reset")],
    ["inconclusive HTTP error", new Error("Juntos Se Faz API error: 502")],
    ["invalid JSON", new SyntaxError("Unexpected token")],
  ])("keeps an ambiguous %s result as unknown and prevents another call", async (_name, error) => {
    const gateway = createGateway();
    gateway.createPix.mockRejectedValue(error);
    const paymentService = new PaymentService(TestDataSource, gateway);

    const result = await paymentService.create(appointment.id);
    const savedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });
    const repeatedResult = await paymentService.create(appointment.id);

    expect(result.payment.status).toBe(PaymentStatus.UNKNOWN);
    expect(result.payment.gatewayStatus).toBeNull();
    expect(result.payment.gatewayPaymentId).toBeNull();
    expect(savedAppointment?.status).toBe(AppointmentStatus.PENDING);
    expect(repeatedResult.payment.id).toBe(result.payment.id);
    expect(repeatedResult.created).toBe(false);
    expect(gateway.createPix).toHaveBeenCalledTimes(1);
  });

  it("stores an invalid gateway response as unknown", async () => {
    const gateway = createGateway();
    gateway.createPix.mockResolvedValue(
      createPixResponse({ status: "processing" } as never),
    );
    const paymentService = new PaymentService(TestDataSource, gateway);

    const result = await paymentService.create(appointment.id);
    const savedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });

    expect(result.payment.status).toBe(PaymentStatus.UNKNOWN);
    expect(result.payment.gatewayStatus).toBeNull();
    expect(result.payment.gatewayPaymentId).toBeNull();
    expect(savedAppointment?.status).toBe(AppointmentStatus.PENDING);
  });

  it("marks a request that did not start as failed and cancels the appointment", async () => {
    const gateway = createGateway();
    gateway.createPix.mockRejectedValue(
      new GatewayRequestNotStartedError("Gateway configuration missing"),
    );
    const paymentService = new PaymentService(TestDataSource, gateway);

    const result = await paymentService.create(appointment.id);
    const savedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });

    expect(result.payment.status).toBe(PaymentStatus.FAILED);
    expect(result.payment.gatewayStatus).toBeNull();
    expect(result.payment.gatewayPaymentId).toBeNull();
    expect(savedAppointment?.status).toBe(AppointmentStatus.CANCELLED);
  });

  it("does not call the gateway again if persisting its response fails", async () => {
    let transactionCount = 0;
    const dataSource = new Proxy(TestDataSource, {
      get(target, property) {
        if (property === "transaction") {
          return (callback: (manager: unknown) => Promise<unknown>) => {
            transactionCount += 1;
            const transaction = Reflect.get(target, property, target).bind(target);

            if (transactionCount !== 2) {
              return transaction(callback);
            }

            return transaction((manager: {
              getRepository: (entity: unknown) => object;
            }) => {
              const wrappedManager = new Proxy(manager, {
                get(managerTarget, managerProperty) {
                  if (managerProperty === "getRepository") {
                    return (entity: unknown) => {
                      const repository = managerTarget.getRepository(entity);
                      if (entity !== Payment) {
                        return repository;
                      }

                      return new Proxy(repository, {
                        get(repositoryTarget, repositoryProperty) {
                          if (repositoryProperty === "save") {
                            return async () => {
                              throw new Error(
                                "Database response persistence failed",
                              );
                            };
                          }
                          return Reflect.get(repositoryTarget, repositoryProperty);
                        },
                      });
                    };
                  }
                  return Reflect.get(managerTarget, managerProperty);
                },
              });

              return callback(wrappedManager);
            });
          };
        }

        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as typeof TestDataSource;
    const gateway = createGateway();
    const paymentService = new PaymentService(dataSource, gateway);

    await expect(paymentService.create(appointment.id)).rejects.toThrow(
      "Database response persistence failed",
    );

    const savedIntent = await TestDataSource.getRepository(Payment).findOne({
      where: { appointment: { id: appointment.id } },
    });
    const savedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });
    const repeat = await new PaymentService(TestDataSource, gateway).create(
      appointment.id,
    );

    expect(savedIntent?.status).toBe(PaymentStatus.CREATING);
    expect(savedAppointment?.status).toBe(AppointmentStatus.PENDING);
    expect(repeat.payment.id).toBe(savedIntent?.id);
    expect(repeat.created).toBe(false);
    expect(gateway.createPix).toHaveBeenCalledTimes(1);
  });

  it("allows only one concurrent request to create an intent and call the gateway", async () => {
    let precheckCount = 0;
    let releasePrechecks: (() => void) | undefined;
    const bothPrechecksFinished = new Promise<void>((resolve) => {
      releasePrechecks = resolve;
    });
    const dataSource = new Proxy(TestDataSource, {
      get(target, property) {
        if (property === "getRepository") {
          return (entity: unknown) => {
            const repository = Reflect.get(target, property, target).call(
              target,
              entity,
            ) as { findOne: (...args: unknown[]) => Promise<unknown> };

            if (entity !== Payment) {
              return repository;
            }

            const originalFindOne = repository.findOne.bind(repository);
            return {
              ...repository,
              findOne: async (...args: unknown[]) => {
                const result = await originalFindOne(...args);
                if (precheckCount < 2) {
                  precheckCount += 1;
                  if (precheckCount === 2) {
                    releasePrechecks?.();
                  }
                  await bothPrechecksFinished;
                }
                return result;
              },
            };
          };
        }

        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as typeof TestDataSource;
    const gateway = createGateway();
    const paymentService = new PaymentService(dataSource, gateway);

    const results = await Promise.all([
      paymentService.create(appointment.id),
      paymentService.create(appointment.id),
    ]);

    const paymentRows = await TestDataSource.getRepository(Payment).find({
      where: { appointment: { id: appointment.id } },
    });

    expect(paymentRows).toHaveLength(1);
    expect(results.filter(({ created }) => created)).toHaveLength(1);
    expect(results[0].payment.id).toBe(results[1].payment.id);
    expect(gateway.createPix).toHaveBeenCalledTimes(1);
  });

  it("persists internal states and nullable gateway fields", async () => {
    const repository = TestDataSource.getRepository(Payment);
    let payment = repository.create({
      appointment,
      amount: appointment.price,
      gatewayPaymentId: null,
      reference: "PB-AGENDA-LOCAL-INTENT",
      pixCode: null,
      status: PaymentStatus.CREATING,
      gatewayStatus: null,
      simulated: true,
    });

    payment = await repository.save(payment);

    expect(payment.gatewayPaymentId).toBeNull();
    expect(payment.gatewayStatus).toBeNull();

    for (const status of Object.values(PaymentStatus)) {
      payment.status = status;
      payment = await repository.save(payment);

      const persistedPayment = await repository.findOneBy({ id: payment.id });
      expect(persistedPayment?.status).toBe(status);
    }

    for (const gatewayStatus of gatewayPaymentStatuses) {
      payment.gatewayStatus = gatewayStatus;
      payment = await repository.save(payment);

      const persistedPayment = await repository.findOneBy({ id: payment.id });
      expect(persistedPayment?.gatewayStatus).toBe(gatewayStatus);
    }

    payment.gatewayStatus = null;
    payment = await repository.save(payment);
    expect(payment.gatewayStatus).toBeNull();
  });

  it("keeps a payment without a gateway ID unchanged when synchronizing", async () => {
    const repository = TestDataSource.getRepository(Payment);
    const payment = await repository.save(
      repository.create({
        appointment,
        amount: appointment.price,
        gatewayPaymentId: null,
        reference: "PB-AGENDA-UNKNOWN-INTENT",
        pixCode: null,
        status: PaymentStatus.UNKNOWN,
        gatewayStatus: null,
        simulated: true,
      }),
    );
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const synchronizedPayment = await paymentService.syncStatus(payment.id);

    expect(gateway.getPix).not.toHaveBeenCalled();
    expect(synchronizedPayment?.status).toBe(PaymentStatus.UNKNOWN);
    expect(synchronizedPayment?.gatewayPaymentId).toBeNull();
    expect(synchronizedPayment?.gatewayStatus).toBeNull();
  });

  it("backfills existing payment statuses and safely rolls the migration back", async () => {
    const queryRunner = TestDataSource.createQueryRunner();
    const schema = `payment_migration_${randomUUID().replaceAll("-", "")}`;
    const migration = new AddPaymentIntentStates1798736526419();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await createLegacyPaymentSchema(queryRunner, schema);

      await migration.up(queryRunner);

      const migratedPayments = await queryRunner.query(
        `SELECT "id", "status"::text AS "status", "gateway_status"::text AS "gateway_status"
         FROM "payments" ORDER BY "id"`,
      );
      expect(migratedPayments).toEqual(
        legacyPaymentStatuses.map((status, index) => ({
          id: index + 1,
          status,
          gateway_status: status,
        })),
      );

      await migration.down(queryRunner);

      const rolledBackPayments = await queryRunner.query(
        `SELECT "id", "status"::text AS "status", "gateway_payment_id"
         FROM "payments" ORDER BY "id"`,
      );
      expect(rolledBackPayments).toEqual(
        legacyPaymentStatuses.map((status, index) => ({
          id: index + 1,
          status,
          gateway_payment_id: `gateway-${index + 1}`,
        })),
      );
    } finally {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      await queryRunner.release();
    }
  });

  it.each([
    {
      name: "creating status",
      mutation: `UPDATE "payments" SET "status" = 'creating' WHERE "id" = 1`,
    },
    {
      name: "unknown status",
      mutation: `UPDATE "payments" SET "status" = 'unknown' WHERE "id" = 1`,
    },
    {
      name: "null gateway payment ID",
      mutation: `UPDATE "payments" SET "gateway_payment_id" = NULL WHERE "id" = 1`,
    },
    {
      name: "null gateway status for a known internal status",
      mutation: `UPDATE "payments" SET "gateway_status" = NULL WHERE "id" = 1`,
    },
    {
      name: "divergent gateway status",
      mutation: `UPDATE "payments" SET "gateway_status" = 'pending' WHERE "id" = 2`,
    },
  ])("blocks rollback for $name without partial changes", async ({ mutation }) => {
    const queryRunner = TestDataSource.createQueryRunner();
    const schema = `payment_rollback_${randomUUID().replaceAll("-", "")}`;
    const migration = new AddPaymentIntentStates1798736526419();
    let schemaCommitted = false;

    await queryRunner.connect();

    try {
      await queryRunner.startTransaction();
      await createLegacyPaymentSchema(queryRunner, schema);
      await migration.up(queryRunner);
      await queryRunner.commitTransaction();
      schemaCommitted = true;

      await queryRunner.startTransaction();
      await queryRunner.query(`SET LOCAL search_path TO "${schema}", public`);
      await queryRunner.query(mutation);
      const paymentsBeforeRollback = await queryRunner.query(
        `SELECT "id", "status"::text AS "status",
                "gateway_status"::text AS "gateway_status", "gateway_payment_id"
         FROM "payments" ORDER BY "id"`,
      );
      await queryRunner.query("SAVEPOINT rollback_guard");

      await expect(migration.down(queryRunner)).rejects.toThrow(
        "Cannot safely roll back payment intent states",
      );

      await queryRunner.query("ROLLBACK TO SAVEPOINT rollback_guard");
      await queryRunner.query("RELEASE SAVEPOINT rollback_guard");
      await expectMigratedPaymentSchemaUnchanged(
        queryRunner,
        schema,
        paymentsBeforeRollback,
      );
      await queryRunner.rollbackTransaction();
    } finally {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }

      if (schemaCommitted) {
        await queryRunner.startTransaction();
        await queryRunner.query(`DROP SCHEMA "${schema}" CASCADE`);
        await queryRunner.commitTransaction();
      }

      await queryRunner.release();
    }
  });

  it("throws when the appointment does not exist", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    await expect(
      paymentService.create("00000000-0000-4000-8000-000000000000"),
    ).rejects.toThrow("Appointment not found");

    expect(gateway.createPix).not.toHaveBeenCalled();
  });

  it("returns an existing payment without calling the gateway again", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const firstResult = await paymentService.create(appointment.id);
    const secondResult = await paymentService.create(appointment.id);

    expect(firstResult.created).toBe(true);
    expect(secondResult.created).toBe(false);
    expect(secondResult.payment.id).toBe(firstResult.payment.id);

    expect(gateway.createPix).toHaveBeenCalledTimes(1);
  });

  it("finds a payment by ID including its appointment", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = (await paymentService.create(appointment.id)).payment;
    const foundPayment = await paymentService.findById(createdPayment.id);

    expect(foundPayment).not.toBeNull();
    expect(foundPayment?.id).toBe(createdPayment.id);
    expect(foundPayment?.appointment.id).toBe(appointment.id);
  });

  it("returns null when the payment does not exist", async () => {
    const paymentService = new PaymentService(TestDataSource, createGateway());

    const payment = await paymentService.findById(
      "00000000-0000-4000-8000-000000000000",
    );

    expect(payment).toBeNull();
  });

  it("synchronizes payment status and Pix code from the gateway", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = (await paymentService.create(appointment.id)).payment;

    const {
      amount: _amount,
      currency: _currency,
      reference: _reference,
      ...queryResponse
    } = createPixResponse({
      id: createdPayment.gatewayPaymentId,
      reference: createdPayment.reference,
      status: "approved",
      simulated: false,
      pix_code: "updated-pix-code",
    });
    gateway.getPix.mockResolvedValue(queryResponse);

    const updatedPayment = await paymentService.syncStatus(createdPayment.id);

    expect(gateway.getPix).toHaveBeenCalledWith(
      createdPayment.gatewayPaymentId,
    );
    expect(updatedPayment?.status).toBe(PaymentStatus.APPROVED);
    expect(updatedPayment?.pixCode).toBe("updated-pix-code");
    expect(updatedPayment?.simulated).toBe(false);

    const persistedPayment = await TestDataSource.getRepository(
      Payment,
    ).findOneBy({
      id: createdPayment.id,
    });

    expect(persistedPayment?.status).toBe(PaymentStatus.APPROVED);
    expect(persistedPayment?.pixCode).toBe("updated-pix-code");

    const persistedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });
    expect(persistedAppointment?.status).toBe(AppointmentStatus.CONFIRMED);
  });

  it("preserves the existing Pix code when the gateway does not return one", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = (await paymentService.create(appointment.id)).payment;

    gateway.getPix.mockResolvedValue(
      createPixResponse({
        id: createdPayment.gatewayPaymentId ?? "missing-gateway-id",
        reference: createdPayment.reference,
        status: "pending",
        pix_code: undefined,
      }),
    );

    const updatedPayment = await paymentService.syncStatus(createdPayment.id);

    expect(updatedPayment?.pixCode).toBe(createdPayment.pixCode);
  });

  it("returns null when synchronizing a payment that does not exist", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const result = await paymentService.syncStatus(
      "00000000-0000-4000-8000-000000000000",
    );

    expect(result).toBeNull();
    expect(gateway.getPix).not.toHaveBeenCalled();
  });

  it("does not update the local payment when the gateway request fails", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);

    const createdPayment = (await paymentService.create(appointment.id)).payment;

    gateway.getPix.mockRejectedValue(new Error("Gateway unavailable"));

    await expect(paymentService.syncStatus(createdPayment.id)).rejects.toThrow(
      "Gateway unavailable",
    );

    const persistedPayment = await TestDataSource.getRepository(
      Payment,
    ).findOneBy({
      id: createdPayment.id,
    });

    expect(persistedPayment?.status).toBe(PaymentStatus.PENDING);
    expect(persistedPayment?.pixCode).toBe(createdPayment.pixCode);
  });

  it("rejects a matching gateway ID with a different reference without changing either record", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);
    const payment = (await paymentService.create(appointment.id)).payment;
    const paymentRepository = TestDataSource.getRepository(Payment);
    const appointmentRepository = TestDataSource.getRepository(Appointment);
    const paymentBefore = await paymentRepository.findOne({
      where: { id: payment.id },
    });
    const appointmentBefore = await appointmentRepository.findOneBy({
      id: appointment.id,
    });

    gateway.getPix.mockResolvedValue(
      createPixResponse({
        id: payment.gatewayPaymentId ?? "missing-gateway-id",
        reference: `${payment.reference}-different`,
        status: "approved",
        pix_code: "different-pix-code",
        simulated: false,
      }),
    );

    await expect(paymentService.syncStatus(payment.id)).rejects.toBeInstanceOf(
      InvalidPixResponseError,
    );

    const paymentAfter = await paymentRepository.findOne({
      where: { id: payment.id },
    });
    const appointmentAfter = await appointmentRepository.findOneBy({
      id: appointment.id,
    });

    expect(paymentAfter).toEqual(paymentBefore);
    expect(appointmentAfter).toEqual(appointmentBefore);
  });

  it.each(["pending", "declined", "cancelled", "failed"] as const)(
    "does not regress an approved payment when a later gateway response is %s",
    async (laterGatewayStatus) => {
      const gateway = createGateway();
      const paymentService = new PaymentService(TestDataSource, gateway);
      const createdPayment = (await paymentService.create(appointment.id)).payment;

      gateway.getPix.mockResolvedValueOnce(
        createPixResponse({
          id: createdPayment.gatewayPaymentId ?? "missing-gateway-id",
          reference: createdPayment.reference,
          status: "approved",
        }),
      );
      const approvedPayment = await paymentService.syncStatus(
        createdPayment.id,
      );

      expect(approvedPayment?.status).toBe(PaymentStatus.APPROVED);

      gateway.getPix.mockResolvedValueOnce(
        createPixResponse({
          id: createdPayment.gatewayPaymentId ?? "missing-gateway-id",
          reference: createdPayment.reference,
          status: laterGatewayStatus,
        }),
      );
      const subsequentPayment = await paymentService.syncStatus(
        createdPayment.id,
      );
      const savedAppointment = await TestDataSource.getRepository(
        Appointment,
      ).findOneBy({ id: appointment.id });

      expect(subsequentPayment?.status).toBe(PaymentStatus.APPROVED);
      expect(subsequentPayment?.gatewayStatus).toBe(laterGatewayStatus);
      expect(savedAppointment?.status).toBe(AppointmentStatus.CONFIRMED);
    },
  );

  it.each([
    [PaymentStatus.DECLINED, "declined"],
    [PaymentStatus.CANCELLED, "cancelled"],
    [PaymentStatus.FAILED, "failed"],
  ] as const)(
    "preserves terminal Payment %s when the gateway later reports pending",
    async (terminalStatus, terminalGatewayStatus) => {
      const gateway = createGateway();
      const paymentService = new PaymentService(TestDataSource, gateway);
      const payment = (await paymentService.create(appointment.id)).payment;
      payment.status = terminalStatus;
      payment.gatewayStatus = terminalGatewayStatus;
      payment.appointment.status = AppointmentStatus.CANCELLED;
      await TestDataSource.getRepository(Appointment).save(payment.appointment);
      await TestDataSource.getRepository(Payment).save(payment);

      gateway.getPix.mockResolvedValue(
        createPixResponse({
          id: payment.gatewayPaymentId ?? "missing-gateway-id",
          reference: payment.reference,
          status: "pending",
        }),
      );

      const synchronized = await paymentService.syncStatus(payment.id);
      const savedAppointment = await TestDataSource.getRepository(
        Appointment,
      ).findOneBy({ id: appointment.id });

      expect(synchronized?.status).toBe(terminalStatus);
      expect(synchronized?.gatewayStatus).toBe("pending");
      expect(savedAppointment?.status).toBe(AppointmentStatus.CANCELLED);
    },
  );

  it("does not reopen a cancelled appointment when a pending response arrives", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);
    const payment = (await paymentService.create(appointment.id)).payment;
    await TestDataSource.getRepository(Appointment).update(appointment.id, {
      status: AppointmentStatus.CANCELLED,
    });
    gateway.getPix.mockResolvedValue(
      createPixResponse({
        id: payment.gatewayPaymentId ?? "missing-gateway-id",
        reference: payment.reference,
        status: "pending",
      }),
    );

    const synchronized = await paymentService.syncStatus(payment.id);
    const savedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });

    expect(synchronized?.status).toBe(PaymentStatus.PENDING);
    expect(savedAppointment?.status).toBe(AppointmentStatus.CANCELLED);
  });

  it("records a late gateway approval but keeps the cancelled appointment closed", async () => {
    const gateway = createGateway();
    const paymentService = new PaymentService(TestDataSource, gateway);
    const payment = (await paymentService.create(appointment.id)).payment;
    payment.status = PaymentStatus.DECLINED;
    payment.gatewayStatus = "declined";
    payment.appointment.status = AppointmentStatus.CANCELLED;
    await TestDataSource.getRepository(Appointment).save(payment.appointment);
    await TestDataSource.getRepository(Payment).save(payment);
    jest.spyOn(console, "warn").mockImplementation(() => {});
    gateway.getPix.mockResolvedValue(
      createPixResponse({
        id: payment.gatewayPaymentId ?? "missing-gateway-id",
        reference: payment.reference,
        status: "approved",
      }),
    );

    const synchronized = await paymentService.syncStatus(payment.id);
    const savedAppointment = await TestDataSource.getRepository(
      Appointment,
    ).findOneBy({ id: appointment.id });

    expect(synchronized?.status).toBe(PaymentStatus.APPROVED);
    expect(synchronized?.gatewayStatus).toBe("approved");
    expect(savedAppointment?.status).toBe(AppointmentStatus.CANCELLED);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
