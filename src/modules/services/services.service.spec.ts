import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ServicesService } from './services.service';
import { PrismaService } from '../../prisma/prisma.service';

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockService = {
  id: 'service-uuid-001',
  title: 'Deep Tissue Massage',
  description: 'A therapeutic massage.',
  duration: 60,
  price: '120.00',
  isActive: true,
  userId: 'owner-uuid-001',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPrisma = {
  service: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  booking: {
    count: jest.fn(),
  },
  $transaction: jest.fn(),
};

describe('ServicesService', () => {
  let servicesService: ServicesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    servicesService = module.get<ServicesService>(ServicesService);
    jest.clearAllMocks();
  });

  // ── create ─────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('should create and return a service', async () => {
      mockPrisma.service.create.mockResolvedValue(mockService);

      const dto = {
        title: 'Deep Tissue Massage',
        description: 'A therapeutic massage.',
        duration: 60,
        price: 120.00,
      };

      const result = await servicesService.create(dto, 'owner-uuid-001');

      expect(result).toEqual(mockService);
      expect(mockPrisma.service.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: dto.title,
          userId: 'owner-uuid-001',
          isActive: true,
        }),
      });
    });
  });

  // ── findOne ────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('should return a service by ID', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockService);

      const result = await servicesService.findOne('service-uuid-001');
      expect(result).toEqual(mockService);
    });

    it('should throw NotFoundException if service does not exist', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(null);

      await expect(
        servicesService.findOne('non-existent-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── update ─────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('should update and return a service if caller is owner', async () => {
      const updated = { ...mockService, title: 'Updated Title' };
      mockPrisma.service.findUnique.mockResolvedValue(mockService);
      mockPrisma.service.update.mockResolvedValue(updated);

      const result = await servicesService.update(
        'service-uuid-001',
        { title: 'Updated Title' },
        'owner-uuid-001',
      );

      expect(result.title).toBe('Updated Title');
    });

    it('should throw ForbiddenException if caller is not the owner', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockService);

      await expect(
        servicesService.update(
          'service-uuid-001',
          { title: 'Updated Title' },
          'different-user-uuid',
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── remove ─────────────────────────────────────────────────────────────
  describe('remove()', () => {
    it('should delete a service with no active bookings', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockService);
      mockPrisma.booking.count.mockResolvedValue(0);
      mockPrisma.service.delete.mockResolvedValue(mockService);

      await expect(
        servicesService.remove('service-uuid-001', 'owner-uuid-001'),
      ).resolves.not.toThrow();

      expect(mockPrisma.service.delete).toHaveBeenCalledWith({
        where: { id: 'service-uuid-001' },
      });
    });

    it('should throw ForbiddenException when active bookings exist', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockService);
      mockPrisma.booking.count.mockResolvedValue(3);

      await expect(
        servicesService.remove('service-uuid-001', 'owner-uuid-001'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if caller is not the owner', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockService);

      await expect(
        servicesService.remove('service-uuid-001', 'non-owner-uuid'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── findAll ────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('should return paginated services', async () => {
      mockPrisma.$transaction.mockResolvedValue([[mockService], 1]);

      const query = { page: 1, limit: 10, skip: 0 } as any;
      const result = await servicesService.findAll(query);

      expect(result.items).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });
  });
});
