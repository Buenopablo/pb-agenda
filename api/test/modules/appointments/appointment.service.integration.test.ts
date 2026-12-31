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
import {
  Appointment,
  AppointmentStatus,
} from "../../../src/modules/appointments/entities/appointment.entity.js";
import { AppointmentService } from "../../../src/modules/appointments/services/appointment.service.js";
import { Customer } from "../../../src/modules/customers/entities/customer.entity.js";
import {
  Payment,
  PaymentStatus,
} from "../../../src/modules/payments/entities/payment.entity.js";
import { PaymentService } from "../../../src/modules/payments/services/payment.service.js";
import { Service } from "../../../src/modules/services/entities/service.entity.js";
import type {
  CreatePixResponse,
  CreatePixRequest,
  GetPixResponse,
} from "../../../src/integrations/gateways/juntos-se-faz/juntos-se-faz.types.js";
import type {
  DataSource,
  EntityManager,
  EntityTarget,
  FindOneOptions,
  Repository,
} from "typeorm";

const BUSINESS_DATE = "2035-04-16";
const APPOINTMENT_LOCK_NAMESPACE = 0x50424147;
const BUSINESS_DATE_LOCK_KEY = 20350416;
const FIXED_NOW = new Date("2035-04-01T12:00:00.000Z").getTime();
const EXPIRATION_NOW = new Date("2035-04-01T12:10:00.000Z");

function scheduledAt(localTime: string): Date {
  return new Date(`${BUSINESS_DATE}T${localTime}:00-03:00`);
}

function createPaymentGateway() {
  return {
    createPix: jest.fn(
      async (request: CreatePixRequest): Promise<CreatePixResponse> => ({
        id: "gateway-payment-expiration-test",
        amount: request.amount,
        currency: request.currency,
        reference: request.reference,
        type: "pix",
        status: "pending",
        environment: "test",
        simulated: true,
        created_at: EXPIRATION_NOW.toISOString(),
      }),
    ),
    getPix: jest.fn(async (): Promise<GetPixResponse> => ({
      id: "gateway-payment-expiration-test",
      amount: 250,
      currency: "BRL",
      reference: "PB-AGENDA-EXPIRATION-TEST",
      type: "pix",
      status: "pending",
      environment: "test",
      simulated: true,
      created_at: EXPIRATION_NOW.toISOString(),
    })),
  };
}

function pauseAfterAppointmentLock(
  dataSource: DataSource,
  onLockAcquired: () => void,
  releaseLock: Promise<void>,
): DataSource {
  return new Proxy(dataSource, {
    get(target, property) {
      if (property !== "transaction") {
        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      }

      return (runInTransaction: (manager: EntityManager) => Promise<unknown>) =>
        target.transaction(async (manager) => {
          const originalGetRepository = manager.getRepository.bind(manager);
          const wrappedManager = new Proxy(manager, {
            get(managerTarget, managerProperty) {
              if (managerProperty !== "getRepository") {
                const value = Reflect.get(
                  managerTarget,
                  managerProperty,
                  managerTarget,
                );
                return typeof value === "function"
                  ? value.bind(managerTarget)
                  : value;
              }

              return (entity: EntityTarget<Appointment>) => {
                const repository = originalGetRepository(entity);
                if (entity !== Appointment) {
                  return repository;
                }

                return new Proxy(repository, {
                  get(repositoryTarget, repositoryProperty) {
                    if (repositoryProperty !== "findOne") {
                      const value = Reflect.get(
                        repositoryTarget,
                        repositoryProperty,
                        repositoryTarget,
                      );
                      return typeof value === "function"
                        ? value.bind(repositoryTarget)
                        : value;
                    }

                    return async (options: FindOneOptions<Appointment>) => {
                      const appointment = await repositoryTarget.findOne(options);
                      if (options.lock?.mode === "pessimistic_write") {
                        onLockAcquired();
                        await releaseLock;
                      }
                      return appointment;
                    };
                  },
                }) as Repository<Appointment>;
              };
            },
          });

          return runInTransaction(wrappedManager);
        });
    },
  }) as DataSource;
}

function createDeferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

async function waitForAdvisoryLockWaiters(expectedCount: number): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const rows = await TestDataSource.query(
      `SELECT COUNT(*)::integer AS "count"
       FROM pg_locks
       WHERE "locktype" = 'advisory'
         AND "classid" = $1::oid
         AND "objid" = $2::oid
         AND "objsubid" = 2
         AND "granted" = false`,
      [APPOINTMENT_LOCK_NAMESPACE, BUSINESS_DATE_LOCK_KEY],
    );

    if (rows[0]?.count >= expectedCount) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error(`Expected ${expectedCount} advisory lock waiters`);
}

async function waitForAppointmentRowLockWaiters(
  expectedCount: number,
): Promise<void> {
  for (let attempt = 0; attempt < 250; attempt += 1) {
    const rows = await TestDataSource.query(
      `SELECT COUNT(*)::integer AS "count"
       FROM pg_stat_activity
       WHERE "datname" = current_database()
         AND "pid" <> pg_backend_pid()
         AND "wait_event_type" = 'Lock'
         AND "query" ILIKE '%appointments%'
         AND "query" ILIKE '%FOR UPDATE%'`,
    );

    if (Number(rows[0]?.count ?? 0) >= expectedCount) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error(`Expected ${expectedCount} Appointment row-lock waiters`);
}

describe("AppointmentService integration", () => {
  let customer: Customer;
  let service: Service;
  const additionalServices: Service[] = [];
  let appointmentService: AppointmentService;

  beforeAll(async () => {
    if (!TestDataSource.isInitialized) {
      await TestDataSource.initialize();
    }
    await TestDataSource.runMigrations();
  });

  beforeEach(async () => {
    jest.spyOn(Date, "now").mockReturnValue(FIXED_NOW);

    const customerRepository = TestDataSource.getRepository(Customer);
    const serviceRepository = TestDataSource.getRepository(Service);

    customer = await customerRepository.save(
      customerRepository.create({
        name: "Appointment lock integration test",
        email: `appointment-lock-${crypto.randomUUID()}@example.com`,
        phone: "48999999999",
      }),
    );
    service = await serviceRepository.save(
      serviceRepository.create({
        name: `Long service ${crypto.randomUUID()}`,
        description: "Appointment advisory lock integration test",
        price: "250.00",
        durationMinutes: 120,
        active: true,
      }),
    );
    appointmentService = new AppointmentService(TestDataSource);
  });

  afterEach(async () => {
    jest.restoreAllMocks();

    if (!TestDataSource.isInitialized) {
      return;
    }

    await TestDataSource.query(
      `DELETE FROM "payments"
       WHERE "appointment_id" IN (
         SELECT "id" FROM "appointments" WHERE "customer_id" = $1
       )`,
      [customer.id],
    );
    await TestDataSource.query(
      `DELETE FROM "appointments" WHERE "customer_id" = $1`,
      [customer.id],
    );
    for (const additionalService of additionalServices.splice(0)) {
      await TestDataSource.getRepository(Service).delete({
        id: additionalService.id,
      });
    }
    await TestDataSource.getRepository(Service).delete({ id: service.id });
    await TestDataSource.getRepository(Customer).delete({ id: customer.id });
  });

  afterAll(async () => {
    if (TestDataSource.isInitialized) {
      await TestDataSource.destroy();
    }
  });

  it("allows only one of two overlapping concurrent creations", async () => {
    const blocker = TestDataSource.createQueryRunner();
    await blocker.connect();
    await blocker.startTransaction();
    await blocker.query(
      "SELECT pg_advisory_xact_lock($1::integer, $2::integer)",
      [APPOINTMENT_LOCK_NAMESPACE, BUSINESS_DATE_LOCK_KEY],
    );

    const firstRequest = appointmentService.create({
      customerId: customer.id,
      serviceId: service.id,
      scheduledAt: scheduledAt("09:00"),
    });
    const secondRequest = appointmentService.create({
      customerId: customer.id,
      serviceId: service.id,
      scheduledAt: scheduledAt("10:30"),
    });

    try {
      await waitForAdvisoryLockWaiters(2);
    } finally {
      if (blocker.isTransactionActive) {
        await blocker.commitTransaction();
      }
      await blocker.release();
    }

    const results = await Promise.allSettled([firstRequest, secondRequest]);
    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<Appointment> =>
        result.status === "fulfilled",
    );
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBeInstanceOf(Error);
    expect((rejected[0]?.reason as Error).message).toBe(
      "Appointment time unavailable",
    );

    const persistedAppointments = await TestDataSource.getRepository(
      Appointment,
    ).find({ where: { customer: { id: customer.id } } });
    expect(persistedAppointments).toHaveLength(1);
  });

  it("accepts adjacent appointments whose service durations meet exactly", async () => {
    await appointmentService.create({
      customerId: customer.id,
      serviceId: service.id,
      scheduledAt: scheduledAt("09:00"),
    });

    const adjacentAppointment = await appointmentService.create({
      customerId: customer.id,
      serviceId: service.id,
      scheduledAt: scheduledAt("11:00"),
    });

    expect(adjacentAppointment.scheduledAt).toEqual(scheduledAt("11:00"));
    expect(
      await TestDataSource.getRepository(Appointment).count({
        where: { customer: { id: customer.id } },
      }),
    ).toBe(2);
  });

  it("uses each service's duration when detecting overlap", async () => {
    const shortService = await TestDataSource.getRepository(Service).save(
      TestDataSource.getRepository(Service).create({
        name: `Short service ${crypto.randomUUID()}`,
        description: null,
        price: "100.00",
        durationMinutes: 60,
        active: true,
      }),
    );
    additionalServices.push(shortService);

    await appointmentService.create({
      customerId: customer.id,
      serviceId: service.id,
      scheduledAt: scheduledAt("09:00"),
    });

    await expect(
      appointmentService.create({
        customerId: customer.id,
        serviceId: shortService.id,
        scheduledAt: scheduledAt("10:30"),
      }),
    ).rejects.toThrow("Appointment time unavailable");
  });

  it.each([
    [AppointmentStatus.PENDING, false],
    [AppointmentStatus.CONFIRMED, false],
    [AppointmentStatus.CANCELLED, true],
    [AppointmentStatus.COMPLETED, true],
  ] as const)(
    "uses status %s when deciding whether an existing appointment blocks a slot",
    async (existingStatus, shouldCreate) => {
      const appointmentRepository = TestDataSource.getRepository(Appointment);
      await appointmentRepository.save(
        appointmentRepository.create({
          customer,
          service,
          scheduledAt: scheduledAt("09:00"),
          price: service.price,
          status: existingStatus,
        }),
      );

      const createRequest = appointmentService.create({
        customerId: customer.id,
        serviceId: service.id,
        scheduledAt: scheduledAt("10:30"),
      });

      if (shouldCreate) {
        await expect(createRequest).resolves.toBeInstanceOf(Appointment);
      } else {
        await expect(createRequest).rejects.toThrow(
          "Appointment time unavailable",
        );
      }
    },
  );

  it("rolls back a conflicting transaction and releases its advisory lock", async () => {
    const appointmentRepository = TestDataSource.getRepository(Appointment);
    await appointmentRepository.save(
      appointmentRepository.create({
        customer,
        service,
        scheduledAt: scheduledAt("09:00"),
        price: service.price,
        status: AppointmentStatus.PENDING,
      }),
    );

    await expect(
      appointmentService.create({
        customerId: customer.id,
        serviceId: service.id,
        scheduledAt: scheduledAt("10:30"),
      }),
    ).rejects.toThrow("Appointment time unavailable");

    const queryRunner = TestDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const rows = await queryRunner.query(
        "SELECT pg_try_advisory_xact_lock($1::integer, $2::integer) AS \"acquired\"",
        [APPOINTMENT_LOCK_NAMESPACE, BUSINESS_DATE_LOCK_KEY],
      );
      expect(rows[0]?.acquired).toBe(true);
    } finally {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      await queryRunner.release();
    }
  });

  describe("expireUnpaidAppointments", () => {
    let expirableAppointment: Appointment;

    beforeEach(async () => {
      const appointmentRepository = TestDataSource.getRepository(Appointment);
      expirableAppointment = await appointmentRepository.save(
        appointmentRepository.create({
          customer,
          service,
          scheduledAt: scheduledAt("13:00"),
          price: service.price,
        }),
      );
    });

    async function setCreatedAt(createdAt: Date): Promise<void> {
      await TestDataSource.getRepository(Appointment).update(
        expirableAppointment.id,
        { createdAt },
      );
    }

    it("does not expire an appointment younger than ten minutes", async () => {
      await setCreatedAt(
        new Date(EXPIRATION_NOW.getTime() - 9 * 60_000 - 59_000),
      );

      const expiredCount = await appointmentService.expireUnpaidAppointments(
        EXPIRATION_NOW,
      );
      const savedAppointment = await TestDataSource.getRepository(
        Appointment,
      ).findOneBy({ id: expirableAppointment.id });

      expect(expiredCount).toBe(0);
      expect(savedAppointment?.status).toBe(AppointmentStatus.PENDING);
    });

    it("expires an appointment exactly ten minutes old", async () => {
      await setCreatedAt(new Date(EXPIRATION_NOW.getTime() - 10 * 60_000));

      const expiredCount = await appointmentService.expireUnpaidAppointments(
        EXPIRATION_NOW,
      );
      const savedAppointment = await TestDataSource.getRepository(
        Appointment,
      ).findOneBy({ id: expirableAppointment.id });

      expect(expiredCount).toBe(1);
      expect(savedAppointment?.status).toBe(AppointmentStatus.CANCELLED);
    });

    it("expires an appointment older than ten minutes", async () => {
      await setCreatedAt(new Date(EXPIRATION_NOW.getTime() - 11 * 60_000));

      const expiredCount = await appointmentService.expireUnpaidAppointments(
        EXPIRATION_NOW,
      );

      expect(expiredCount).toBe(1);
      expect(
        (await TestDataSource.getRepository(Appointment).findOneBy({
          id: expirableAppointment.id,
        }))?.status,
      ).toBe(AppointmentStatus.CANCELLED);
    });

    it.each([
      AppointmentStatus.CANCELLED,
      AppointmentStatus.CONFIRMED,
    ] as const)(
      "does not change an appointment with status %s",
      async (status) => {
        await setCreatedAt(new Date(EXPIRATION_NOW.getTime() - 11 * 60_000));
        await TestDataSource.getRepository(Appointment).update(
          expirableAppointment.id,
          { status },
        );

        const expiredCount = await appointmentService.expireUnpaidAppointments(
          EXPIRATION_NOW,
        );

        expect(expiredCount).toBe(0);
        expect(
          (await TestDataSource.getRepository(Appointment).findOneBy({
            id: expirableAppointment.id,
          }))?.status,
        ).toBe(status);
      },
    );

    it.each([
      PaymentStatus.CREATING,
      PaymentStatus.UNKNOWN,
      PaymentStatus.PENDING,
      PaymentStatus.APPROVED,
      PaymentStatus.DECLINED,
      PaymentStatus.CANCELLED,
      PaymentStatus.FAILED,
    ] as const)(
      "does not expire an appointment with Payment status %s",
      async (status) => {
        await setCreatedAt(new Date(EXPIRATION_NOW.getTime() - 11 * 60_000));
        const gatewayStatus =
          status === PaymentStatus.CREATING || status === PaymentStatus.UNKNOWN
            ? null
            : status;
        const paymentRepository = TestDataSource.getRepository(Payment);
        await paymentRepository.save(
          paymentRepository.create({
            appointment: expirableAppointment,
            amount: expirableAppointment.price,
            gatewayPaymentId: null,
            reference: `PB-AGENDA-EXPIRATION-${crypto.randomUUID()}`,
            pixCode: null,
            status,
            gatewayStatus,
          }),
        );

        const expiredCount = await appointmentService.expireUnpaidAppointments(
          EXPIRATION_NOW,
        );

        expect(expiredCount).toBe(0);
        expect(
          (await TestDataSource.getRepository(Appointment).findOneBy({
            id: expirableAppointment.id,
          }))?.status,
        ).toBe(AppointmentStatus.PENDING);
      },
    );

    it("is idempotent when executed more than once", async () => {
      await setCreatedAt(new Date(EXPIRATION_NOW.getTime() - 11 * 60_000));

      await expect(
        appointmentService.expireUnpaidAppointments(EXPIRATION_NOW),
      ).resolves.toBe(1);
      await expect(
        appointmentService.expireUnpaidAppointments(EXPIRATION_NOW),
      ).resolves.toBe(0);
      expect(
        await TestDataSource.getRepository(Appointment).count({
          where: {
            id: expirableAppointment.id,
            status: AppointmentStatus.CANCELLED,
          },
        }),
      ).toBe(1);
    });

    it.each(["payment-first", "expiration-first"] as const)(
      "does not create a cancelled Appointment when Payment creation races with expiration (%s)",
      async (winner) => {
        await setCreatedAt(new Date(EXPIRATION_NOW.getTime() - 11 * 60_000));
        const gateway = createPaymentGateway();
        const lockAcquired = createDeferred();
        const releaseLock = createDeferred();
        const pausingDataSource = pauseAfterAppointmentLock(
          TestDataSource,
          lockAcquired.resolve,
          releaseLock.promise,
        );
        const paymentService = new PaymentService(
          winner === "payment-first" ? pausingDataSource : TestDataSource,
          gateway,
        );
        const expiringAppointmentService =
          winner === "expiration-first"
            ? new AppointmentService(pausingDataSource)
            : appointmentService;
        const pendingOperations: Promise<unknown>[] = [];

        try {
          const paymentOperation = () =>
            paymentService.create(expirableAppointment.id);
          const expirationOperation = () =>
            expiringAppointmentService.expireUnpaidAppointments(
              EXPIRATION_NOW,
            );
          const firstOperation =
            winner === "payment-first" ? paymentOperation : expirationOperation;
          const secondOperation =
            winner === "payment-first" ? expirationOperation : paymentOperation;

          const firstPromise = firstOperation();
          pendingOperations.push(firstPromise);
          await Promise.race([
            lockAcquired.promise,
            firstPromise.then(() => {
              throw new Error("First operation finished before acquiring lock");
            }),
          ]);

          const secondPromise = secondOperation();
          pendingOperations.push(secondPromise);
          await waitForAppointmentRowLockWaiters(1);
          releaseLock.resolve();

          const [paymentResult, expirationResult] = await Promise.allSettled([
            winner === "payment-first" ? firstPromise : secondPromise,
            winner === "expiration-first" ? firstPromise : secondPromise,
          ]);

          const savedAppointment = await TestDataSource.getRepository(
            Appointment,
          ).findOneBy({ id: expirableAppointment.id });
          const savedPayment = await TestDataSource.getRepository(
            Payment,
          ).findOne({
            where: { appointment: { id: expirableAppointment.id } },
          });

          expect(paymentResult.status).toBe(
            winner === "payment-first" ? "fulfilled" : "rejected",
          );
          expect(expirationResult.status).toBe("fulfilled");

          if (winner === "payment-first") {
            expect(paymentResult.status).toBe("fulfilled");
            expect(expirationResult).toMatchObject({
              status: "fulfilled",
              value: 0,
            });
            expect(savedPayment).not.toBeNull();
            expect(savedAppointment?.status).toBe(AppointmentStatus.PENDING);
            expect(gateway.createPix).toHaveBeenCalledTimes(1);
          } else {
            expect(paymentResult.status).toBe("rejected");
            if (paymentResult.status === "rejected") {
              expect(paymentResult.reason).toBeInstanceOf(Error);
              expect(paymentResult.reason.message).toBe(
                "Appointment is not available for payment",
              );
            }
            expect(expirationResult).toMatchObject({
              status: "fulfilled",
              value: 1,
            });
            expect(savedPayment).toBeNull();
            expect(savedAppointment?.status).toBe(AppointmentStatus.CANCELLED);
            expect(gateway.createPix).not.toHaveBeenCalled();
          }
        } finally {
          releaseLock.resolve();
          await Promise.allSettled(pendingOperations);
        }
      },
    );
  });
});
