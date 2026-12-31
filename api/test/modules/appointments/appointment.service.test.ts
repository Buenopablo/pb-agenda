import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "@jest/globals";

import type { DeepPartial, FindManyOptions, FindOneOptions } from "typeorm";

import { AppDataSource } from "../../../src/database/data-source.js";
import { Appointment } from "../../../src/modules/appointments/entities/appointment.entity.js";
import { AppointmentService } from "../../../src/modules/appointments/services/appointment.service.js";
import { Customer } from "../../../src/modules/customers/entities/customer.entity.js";
import { Service } from "../../../src/modules/services/entities/service.entity.js";

const mockAppointmentRepository = {
  find: jest.fn<
    (options: FindManyOptions<Appointment>) => Promise<Appointment[]>
  >(),
  findOne:
    jest.fn<
      (options: FindOneOptions<Appointment>) => Promise<Appointment | null>
    >(),
  create: jest.fn<(entityLike: DeepPartial<Appointment>) => Appointment>(),
  save: jest.fn<(entity: Appointment) => Promise<Appointment>>(),
};

const mockCustomerRepository = {
  findOne:
    jest.fn<(options: FindOneOptions<Customer>) => Promise<Customer | null>>(),
};

const mockServiceRepository = {
  findOne:
    jest.fn<(options: FindOneOptions<Service>) => Promise<Service | null>>(),
};

describe("AppointmentService", () => {
  let appointmentService: AppointmentService;
  let getRepositorySpy: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    jest.clearAllMocks();

    getRepositorySpy = jest
      .spyOn(AppDataSource, "getRepository")
      .mockReturnValue(mockAppointmentRepository as never);

    appointmentService = new AppointmentService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("findAll", () => {
    it("should return all appointments ordered by scheduled date", async () => {
      const appointments = [
        { id: "appointment-1" },
        { id: "appointment-2" },
      ] as Appointment[];

      mockAppointmentRepository.find.mockResolvedValue(appointments);

      const result = await appointmentService.findAll();

      expect(result).toEqual(appointments);
      expect(mockAppointmentRepository.find).toHaveBeenCalledWith({
        relations: {
          customer: true,
          service: true,
        },
        order: {
          scheduledAt: "ASC",
        },
      });
    });

    it("should return an empty array when there are no appointments", async () => {
      mockAppointmentRepository.find.mockResolvedValue([]);

      const result = await appointmentService.findAll();

      expect(result).toEqual([]);
    });

    it("should propagate repository errors", async () => {
      mockAppointmentRepository.find.mockRejectedValue(
        new Error("Database error"),
      );

      await expect(appointmentService.findAll()).rejects.toThrow(
        "Database error",
      );
    });
  });

  describe("findById", () => {
    it("should return an appointment with customer and service", async () => {
      const appointment = {
        id: "appointment-1",
      } as Appointment;

      mockAppointmentRepository.findOne.mockResolvedValue(appointment);

      const result = await appointmentService.findById("appointment-1");

      expect(result).toEqual(appointment);
      expect(mockAppointmentRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: "appointment-1",
        },
        relations: {
          customer: true,
          service: true,
        },
      });
    });

    it("should return null when the appointment does not exist", async () => {
      mockAppointmentRepository.findOne.mockResolvedValue(null);

      const result = await appointmentService.findById("invalid-id");

      expect(result).toBeNull();
    });

    it("should propagate repository errors", async () => {
      mockAppointmentRepository.findOne.mockRejectedValue(
        new Error("Database error"),
      );

      await expect(
        appointmentService.findById("appointment-1"),
      ).rejects.toThrow("Database error");
    });
  });

  describe("getAvailability", () => {
    const serviceId = "service-1";

    const service = {
      id: serviceId,
      name: "Sofa cleaning",
      price: "150.00",
      active: true,
      durationMinutes: 60,
    } as Service;

    function configureAvailabilityRepositories() {
      getRepositorySpy
        .mockReturnValueOnce(mockServiceRepository as never)
        .mockReturnValueOnce(mockAppointmentRepository as never);

      mockServiceRepository.findOne.mockResolvedValue(service);
      mockAppointmentRepository.find.mockResolvedValue([]);
    }

    it("should return available slots on a business day", async () => {
      configureAvailabilityRepositories();

      const result = await appointmentService.getAvailability(
        "2027-01-11",
        serviceId,
      );

      expect(result).toHaveLength(19);
      expect(result[0]).toBe("2027-01-11T11:00:00.000Z");
      expect(result[result.length - 1]).toBe("2027-01-11T20:00:00.000Z");
    });

    it("should return an empty array on Sundays", async () => {
      const result = await appointmentService.getAvailability(
        "2027-01-10",
        serviceId,
      );

      expect(result).toEqual([]);
      expect(mockServiceRepository.findOne).not.toHaveBeenCalled();
    });

    it("should not return slots that overlap existing appointments", async () => {
      configureAvailabilityRepositories();

      const existingAppointment = {
        id: "appointment-existing",
        scheduledAt: new Date("2027-01-11T13:30:00.000Z"),
        status: "pending",
        service: {
          durationMinutes: 60,
        } as Service,
      } as Appointment;

      mockAppointmentRepository.find.mockResolvedValue([existingAppointment]);

      const result = await appointmentService.getAvailability(
        "2027-01-11",
        serviceId,
      );

      expect(result).not.toContain("2027-01-11T13:00:00.000Z");
      expect(result).not.toContain("2027-01-11T13:30:00.000Z");
      expect(result).not.toContain("2027-01-11T14:00:00.000Z");
      expect(result).toContain("2027-01-11T14:30:00.000Z");
    });
  });

  describe("create", () => {
    const customerId = "customer-1";
    const serviceId = "service-1";
    const scheduledAt = new Date("2027-01-11T14:00:00.000Z");

    const customer = {
      id: customerId,
      name: "Test Customer",
    } as Customer;

    const service = {
      id: serviceId,
      name: "Sofa cleaning",
      price: "150.00",
      active: true,
      durationMinutes: 60,
    } as Service;

    const appointment = {
      id: "appointment-1",
      customer,
      service,
      scheduledAt,
      price: "150.00",
    } as Appointment;

    function configureCreateRepositories() {
      getRepositorySpy
        .mockReturnValueOnce(mockCustomerRepository as never)
        .mockReturnValueOnce(mockServiceRepository as never);

      mockAppointmentRepository.find.mockResolvedValue([]);
    }

    it("should reject an appointment when the time overlaps an existing appointment", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockResolvedValue(customer);
      mockServiceRepository.findOne.mockResolvedValue(service);

      const existingAppointment = {
        id: "appointment-existing",
        scheduledAt: new Date("2027-01-11T13:30:00.000Z"),
        status: "pending",
        service: {
          durationMinutes: 60,
        } as Service,
      } as Appointment;

      mockAppointmentRepository.find.mockResolvedValue([existingAppointment]);

      await expect(
        appointmentService.create({
          customerId,
          serviceId,
          scheduledAt,
        }),
      ).rejects.toThrow("Appointment time unavailable");

      expect(mockAppointmentRepository.save).not.toHaveBeenCalled();
    });

    it("should create an appointment with valid customer and service", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockResolvedValue(customer);
      mockServiceRepository.findOne.mockResolvedValue(service);
      mockAppointmentRepository.create.mockReturnValue(appointment);
      mockAppointmentRepository.save.mockResolvedValue(appointment);

      const result = await appointmentService.create({
        customerId,
        serviceId,
        scheduledAt,
      });

      expect(result).toEqual(appointment);

      expect(mockCustomerRepository.findOne).toHaveBeenCalledWith({
        where: { id: customerId },
      });

      expect(mockServiceRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: serviceId,
          active: true,
        },
      });

      expect(mockAppointmentRepository.create).toHaveBeenCalledWith({
        customer: { id: customerId },
        service: { id: serviceId },
        scheduledAt,
        price: service.price,
      });

      expect(mockAppointmentRepository.save).toHaveBeenCalledWith(appointment);
    });

    it("should throw an error when the customer does not exist", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockResolvedValue(null);

      await expect(
        appointmentService.create({
          customerId,
          serviceId,
          scheduledAt,
        }),
      ).rejects.toThrow("Customer not found");

      expect(mockServiceRepository.findOne).not.toHaveBeenCalled();
      expect(mockAppointmentRepository.save).not.toHaveBeenCalled();
    });

    it("should throw an error when the service does not exist or is inactive", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockResolvedValue(customer);
      mockServiceRepository.findOne.mockResolvedValue(null);

      await expect(
        appointmentService.create({
          customerId,
          serviceId,
          scheduledAt,
        }),
      ).rejects.toThrow("Service not found");

      expect(mockServiceRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: serviceId,
          active: true,
        },
      });

      expect(mockAppointmentRepository.save).not.toHaveBeenCalled();
    });

    it("should propagate customer repository errors", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockRejectedValue(
        new Error("Customer database error"),
      );

      await expect(
        appointmentService.create({
          customerId,
          serviceId,
          scheduledAt,
        }),
      ).rejects.toThrow("Customer database error");
    });

    it("should propagate service repository errors", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockResolvedValue(customer);
      mockServiceRepository.findOne.mockRejectedValue(
        new Error("Service database error"),
      );

      await expect(
        appointmentService.create({
          customerId,
          serviceId,
          scheduledAt,
        }),
      ).rejects.toThrow("Service database error");
    });

    it("should propagate appointment save errors", async () => {
      configureCreateRepositories();

      mockCustomerRepository.findOne.mockResolvedValue(customer);
      mockServiceRepository.findOne.mockResolvedValue(service);
      mockAppointmentRepository.create.mockReturnValue(appointment);
      mockAppointmentRepository.save.mockRejectedValue(
        new Error("Appointment database error"),
      );

      await expect(
        appointmentService.create({
          customerId,
          serviceId,
          scheduledAt,
        }),
      ).rejects.toThrow("Appointment database error");
    });
  });
});
