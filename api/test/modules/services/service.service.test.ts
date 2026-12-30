import {
  jest,
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "@jest/globals";
import { AppDataSource } from "../../../src/database/data-source.js";
import { Service } from "../../../src/modules/services/entities/service.entity.js";
import { ServiceService } from "../../../src/modules/services/services/service.service.js";
import type { DeepPartial, FindManyOptions, FindOneOptions } from "typeorm";

describe("ServiceService", () => {
  let serviceService: ServiceService;

  const mockRepository = {
    find: jest.fn<(options: FindManyOptions<Service>) => Promise<Service[]>>(),

    create: jest.fn<(entityLike: DeepPartial<Service>) => Service>(),

    save: jest.fn<(entity: Service) => Promise<Service>>(),

    findOne:
      jest.fn<(options: FindOneOptions<Service>) => Promise<Service | null>>(),
  };

  beforeEach(() => {
    jest
      .spyOn(AppDataSource, "getRepository")
      .mockReturnValue(mockRepository as never);

    serviceService = new ServiceService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("findAll", () => {
    it("should return all active services ordered by name", async () => {
      const services = [
        {
          id: "uuid-1",
          name: "Higienização de Colchão",
          description: "Limpeza de colchão",
          price: "150.00",
          durationMinutes: 90,
          active: true,
        },
        {
          id: "uuid-2",
          name: "Higienização de Sofá",
          description: "Limpeza de sofá",
          price: "200.00",
          durationMinutes: 120,
          active: true,
        },
      ] as Service[];

      mockRepository.find.mockResolvedValue(services);

      const result = await serviceService.findAll();

      expect(result).toEqual(services);

      expect(mockRepository.find).toHaveBeenCalledWith({
        where: {
          active: true,
        },
        order: {
          name: "ASC",
        },
      });
    });

    it("should return an empty array when there are no active services", async () => {
      mockRepository.find.mockResolvedValue([]);

      const result = await serviceService.findAll();

      expect(result).toEqual([]);
      expect(mockRepository.find).toHaveBeenCalledTimes(1);
    });
  });

  describe("findById", () => {
    it("should return a service when it exists and is active", async () => {
      const service = {
        id: "service-uuid",
        name: "Higienização de sofá",
        description: "Limpeza profissional",
        price: "150.00",
        durationMinutes: 120,
        active: true,
      } as Service;

      mockRepository.findOne.mockResolvedValue(service);

      const result = await serviceService.findById(service.id);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: service.id,
          active: true,
        },
      });

      expect(result).toEqual(service);
    });

    it("should return null when the service does not exist", async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await serviceService.findById("non-existent-id");

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: "non-existent-id",
          active: true,
        },
      });

      expect(result).toBeNull();
    });

    it("should return null when the service is inactive", async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await serviceService.findById("inactive-service-id");

      expect(result).toBeNull();
    });
  });

  describe("create", () => {
    it("should create a service with the provided data", async () => {
      const serviceData = {
        name: "Higienização de sofá",
        description: "Limpeza profissional de sofá",
        price: 150,
        durationMinutes: 120,
      };

      const createdService = {
        id: "service-uuid",
        ...serviceData,
        price: "150.00",
        active: true,
      } as Service;

      mockRepository.create.mockReturnValue(createdService);
      mockRepository.save.mockResolvedValue(createdService);

      const result = await serviceService.create(serviceData);

      expect(mockRepository.create).toHaveBeenCalledWith({
        name: serviceData.name,
        description: serviceData.description,
        price: "150.00",
        durationMinutes: serviceData.durationMinutes,
      });

      expect(mockRepository.save).toHaveBeenCalledWith(createdService);
      expect(result).toEqual(createdService);
    });

    it("should use null when description is not provided", async () => {
      const serviceData = {
        name: "Higienização de colchão",
        price: 200,
        durationMinutes: 90,
      };

      const createdService = {
        id: "service-uuid",
        ...serviceData,
        description: null,
        price: "200.00",
        active: true,
      } as Service;

      mockRepository.create.mockReturnValue(createdService);
      mockRepository.save.mockResolvedValue(createdService);

      await serviceService.create(serviceData);

      expect(mockRepository.create).toHaveBeenCalledWith({
        name: serviceData.name,
        description: null,
        price: "200.00",
        durationMinutes: serviceData.durationMinutes,
      });
    });
  });
});
