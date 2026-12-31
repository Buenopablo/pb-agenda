import "reflect-metadata";
import dotenv from "dotenv";
import path from "node:path";
import { DataSource } from "typeorm";

import { Service } from "../../src/modules/services/entities/service.entity.js";
import { Customer } from "../../src/modules/customers/entities/customer.entity.js";
import { Appointment } from "../../src/modules/appointments/entities/appointment.entity.js";
import { Payment } from "../../src/modules/payments/entities/payment.entity.js";

import { CreateServicesTable1798583940586 } from "../../src/database/migrations/1798583940586-CreateServicesTable.js";
import { CreateCustomersTable1798589540206 } from "../../src/database/migrations/1798589540206-CreateCustomersTable.js";
import { CreateAppointmentsTable1798590903964 } from "../../src/database/migrations/1798590903964-CreateAppointmentsTable.js";
import { AddCustomerAddressFields1798594979939 } from "../../src/database/migrations/1798594979939-AddCustomerAddressFields.js";
import { CreatePaymentsTable1798596002968 } from "../../src/database/migrations/1798596002968-CreatePaymentsTable.js";
import { AddPaymentIntentStates1798736526419 } from "../../src/database/migrations/1798736526419-AddPaymentIntentStates.js";

dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
  quiet: true,
});

const database = process.env.TEST_DATABASE_NAME;

if (database !== "pb_agenda_test") {
  throw new Error('Integration tests must use the "pb_agenda_test" database.');
}

export const TestDataSource = new DataSource({
  type: "postgres",
  host: process.env.TEST_DATABASE_HOST ?? process.env.DATABASE_HOST,
  port: Number(process.env.TEST_DATABASE_PORT ?? process.env.DATABASE_PORT),
  username: process.env.TEST_DATABASE_USER ?? process.env.DATABASE_USER,
  password: process.env.TEST_DATABASE_PASSWORD ?? process.env.DATABASE_PASSWORD,
  database,
  synchronize: false,
  logging: false,
  entities: [Service, Customer, Appointment, Payment],
  migrations: [
    CreateServicesTable1798583940586,
    CreateCustomersTable1798589540206,
    CreateAppointmentsTable1798590903964,
    AddCustomerAddressFields1798594979939,
    CreatePaymentsTable1798596002968,
    AddPaymentIntentStates1798736526419,
  ],
});
