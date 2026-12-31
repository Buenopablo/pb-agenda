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
import { Appointment, AppointmentStatus } from "../../../src/modules/appointments/entities/appointment.entity.js";
import { AppointmentService } from "../../../src/modules/appointments/services/appointment.service.js";
import { Customer } from "../../../src/modules/customers/entities/customer.entity.js";
import { Service } from "../../../src/modules/services/entities/service.entity.js";

const BUSINESS_DATE = "2035-04-16";
const APPOINTMENT_LOCK_NAMESPACE = 0x50424147;
const BUSINESS_DATE_LOCK_KEY = 20350416;
const FIXED_NOW = new Date("2035-04-01T12:00:00.000Z").getTime();

function scheduledAt(localTime: string): Date {
  return new Date(`${BUSINESS_DATE}T${localTime}:00-03:00`);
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
});
