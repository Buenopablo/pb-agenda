import dotenv from "dotenv";
import path from "node:path";
import "reflect-metadata";

import { DataSource } from "typeorm";
import { Service } from "../modules/services/entities/service.entity.js";
import { Customer } from "../modules/customers/entities/customer.entity.js";
import { Appointment } from "../modules/appointments/entities/appointment.entity.js";
import { Payment } from "../modules/payments/entities/payment.entity.js";

dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
  quiet: true,
});

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT),
  username: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  synchronize: false,
  logging: false,
  entities: [Service, Customer, Appointment, Payment],
  migrations: ["src/database/migrations/*.ts"],
});
