import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ServiceQueryDto } from './dto/service-query.dto';
import { paginate, PaginatedResult } from '../../common/dto/pagination.dto';
import { Prisma, Service } from '@prisma/client';

/**
 * ServicesService — all business logic for service management.
 *
 * Design decisions:
 * - Ownership check: only the creator can update/delete their service.
 * - Hard delete: if a service has no future bookings, it is deleted permanently.
 *   If it has bookings, we refuse and ask to deactivate instead.
 * - Price is stored as Decimal; returned as string from Prisma — converted here for consistent typing.
 */
@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateServiceDto, userId: string): Promise<Service> {
    return this.prisma.service.create({
      data: {
        title: dto.title,
        description: dto.description,
        duration: dto.duration,
        price: dto.price,
        isActive: dto.isActive ?? true,
        userId,
      },
    });
  }

  async findAll(query: ServiceQueryDto): Promise<PaginatedResult<Service>> {
    const where: Prisma.ServiceWhereInput = {
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.isActive !== undefined && { isActive: query.isActive }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.service.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.service.count({ where }),
    ]);

    return paginate(items, total, query);
  }

  async findOne(id: string): Promise<Service> {
    const service = await this.prisma.service.findUnique({ where: { id } });
    if (!service) {
      throw new NotFoundException(`Service with ID "${id}" not found.`);
    }
    return service;
  }

  async update(
    id: string,
    dto: UpdateServiceDto,
    userId: string,
  ): Promise<Service> {
    const service = await this.findOne(id);
    this.assertOwnership(service, userId);

    return this.prisma.service.update({
      where: { id },
      data: {
        ...(dto.title && { title: dto.title }),
        ...(dto.description && { description: dto.description }),
        ...(dto.duration !== undefined && { duration: dto.duration }),
        ...(dto.price !== undefined && { price: dto.price }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(id: string, userId: string): Promise<void> {
    const service = await this.findOne(id);
    this.assertOwnership(service, userId);

    // Check for any non-cancelled bookings before deleting
    const activeBookings = await this.prisma.booking.count({
      where: {
        serviceId: id,
        status: { notIn: ['CANCELLED'] },
      },
    });

    if (activeBookings > 0) {
      throw new ForbiddenException(
        `Cannot delete service with ${activeBookings} active booking(s). ` +
          'Deactivate the service (isActive: false) instead.',
      );
    }

    await this.prisma.service.delete({ where: { id } });
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private assertOwnership(service: Service, userId: string): void {
    if (service.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this service.',
      );
    }
  }
}
