import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { BookingQueryDto } from './dto/booking-query.dto';
import { paginate, PaginatedResult } from '../../common/dto/pagination.dto';
import {
  BookingStatus,
  BLOCKED_TRANSITIONS,
} from '../../common/enums/booking-status.enum';

type BookingWithService = Prisma.BookingGetPayload<{
  include: { service: true };
}>;

/**
 * BookingsService — the heart of the booking platform.
 *
 * Business rules enforced here (never in the controller):
 * 1. Service must exist and be active.
 * 2. Booking date cannot be in the past.
 * 3. Booking time cannot be in the past when booking on today's date.
 * 4. Duplicate slot prevention (composite unique — caught and re-thrown as 409).
 * 5. Cancelled bookings cannot be marked completed.
 * 6. Status transitions are validated against BLOCKED_TRANSITIONS.
 */
@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBookingDto): Promise<BookingWithService> {
    // Rule 1: Service must exist and be active
    const service = await this.prisma.service.findUnique({
      where: { id: dto.serviceId },
    });

    if (!service) {
      throw new NotFoundException(
        `Service with ID "${dto.serviceId}" not found.`,
      );
    }

    if (!service.isActive) {
      throw new BadRequestException(
        'This service is currently inactive and cannot accept new bookings.',
      );
    }

    // Rules 2 & 3: Date/time validation
    this.assertBookingDateTimeIsValid(dto.bookingDate, dto.bookingTime);

    // Rules 4 (duplicate): Handled by the DB unique constraint + caught in filter
    // We also check explicitly for a better error message
    const duplicate = await this.prisma.booking.findUnique({
      where: {
        serviceId_bookingDate_bookingTime: {
          serviceId: dto.serviceId,
          bookingDate: new Date(dto.bookingDate),
          bookingTime: dto.bookingTime,
        },
      },
    });

    if (duplicate) {
      throw new ConflictException(
        `This time slot (${dto.bookingDate} at ${dto.bookingTime}) is already booked for this service.`,
      );
    }

    return this.prisma.booking.create({
      data: {
        customerName: dto.customerName,
        customerEmail: dto.customerEmail,
        customerPhone: dto.customerPhone,
        bookingDate: new Date(dto.bookingDate),
        bookingTime: dto.bookingTime,
        notes: dto.notes,
        service: { connect: { id: dto.serviceId } },
      },
      include: { service: true },
    });
  }

  async findAll(
    query: BookingQueryDto,
  ): Promise<PaginatedResult<BookingWithService>> {
    const where = this.buildWhereClause(query);
    const orderBy = this.buildOrderBy(query);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy,
        include: { service: true },
      }),
      this.prisma.booking.count({ where }),
    ]);

    return paginate(items, total, query);
  }

  async findOne(id: string): Promise<BookingWithService> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { service: true },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID "${id}" not found.`);
    }

    return booking;
  }

  async updateStatus(
    id: string,
    dto: UpdateBookingStatusDto,
  ): Promise<BookingWithService> {
    const booking = await this.findOne(id);

    // Rule 5: Validate status transitions
    const blockedTargets = BLOCKED_TRANSITIONS.get(
      booking.status as BookingStatus,
    );
    if (blockedTargets?.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition booking from "${booking.status}" to "${dto.status}". ` +
          'Cancelled bookings cannot be marked as completed.',
      );
    }

    if (booking.status === dto.status) {
      throw new BadRequestException(
        `Booking is already in "${booking.status}" status.`,
      );
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: dto.status },
      include: { service: true },
    });
  }

  async cancel(id: string): Promise<BookingWithService> {
    const booking = await this.findOne(id);

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('This booking is already cancelled.');
    }

    if (booking.status === BookingStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel a completed booking.');
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      include: { service: true },
    });
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  /**
   * Validates that the booking date is not in the past
   * and, if it's today, that the time slot is not in the past.
   */
  private assertBookingDateTimeIsValid(
    bookingDateStr: string,
    bookingTime: string,
  ): void {
    const now = new Date();

    // Parse date as UTC midnight to avoid timezone drift in date-only comparisons
    const bookingDate = new Date(`${bookingDateStr}T00:00:00.000Z`);
    const todayUtc = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    );

    if (bookingDate < todayUtc) {
      throw new BadRequestException(
        'Booking date cannot be in the past. Please select a future date.',
      );
    }

    // If booking is for today — also validate time
    if (bookingDate.getTime() === todayUtc.getTime()) {
      const [hours, minutes] = bookingTime.split(':').map(Number);
      const bookingDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        hours,
        minutes,
      );

      if (bookingDateTime <= now) {
        throw new BadRequestException(
          'Booking time cannot be in the past. Please select a future time slot.',
        );
      }
    }
  }

  private buildWhereClause(query: BookingQueryDto): Prisma.BookingWhereInput {
    const where: Prisma.BookingWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.date) {
      where.bookingDate = new Date(query.date);
    }

    if (query.serviceId) {
      where.serviceId = query.serviceId;
    }

    if (query.search) {
      where.OR = [
        { customerName: { contains: query.search, mode: 'insensitive' } },
        { customerEmail: { contains: query.search, mode: 'insensitive' } },
        { customerPhone: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return where;
  }

  private buildOrderBy(
    query: BookingQueryDto,
  ): Prisma.BookingOrderByWithRelationInput {
    const sortOrder = query.sortOrder ?? 'desc';

    switch (query.sortBy) {
      case 'bookingDate':
        return { bookingDate: sortOrder };
      case 'price':
        return { service: { price: sortOrder } };
      case 'createdAt':
      default:
        return { createdAt: sortOrder };
    }
  }
}
