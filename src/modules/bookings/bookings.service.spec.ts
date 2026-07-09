import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BookingStatus } from '../../common/enums/booking-status.enum';

// ── Helpers ────────────────────────────────────────────────────────────────
/** Returns a date string N days from today (negative = past) */
function futureDateString(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split('T')[0];
}

/** Returns an HH:MM time string N hours from now (for today's date tests) */
function futureTimeString(hoursFromNow: number): string {
  const d = new Date();
  d.setHours(d.getHours() + hoursFromNow);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockActiveService = {
  id: 'service-uuid-001',
  title: 'Test Service',
  isActive: true,
  price: '100.00',
};

const mockBooking = {
  id: 'booking-uuid-001',
  customerName: 'Jane Smith',
  customerEmail: 'jane@example.com',
  customerPhone: '+1-555-0123',
  serviceId: 'service-uuid-001',
  bookingDate: new Date(futureDateString(5)),
  bookingTime: '10:00',
  status: BookingStatus.PENDING,
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  service: mockActiveService,
};

const mockPrisma = {
  service: {
    findUnique: jest.fn(),
  },
  booking: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  $transaction: jest.fn(),
};

describe('BookingsService', () => {
  let bookingsService: BookingsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    bookingsService = module.get<BookingsService>(BookingsService);
    jest.clearAllMocks();
  });

  // ── create ─────────────────────────────────────────────────────────────
  describe('create()', () => {
    const validDto = {
      customerName: 'Jane Smith',
      customerEmail: 'jane@example.com',
      customerPhone: '+1-555-0123',
      serviceId: 'service-uuid-001',
      bookingDate: futureDateString(5),
      bookingTime: '10:00',
    };

    it('should create a booking for a future date', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockActiveService);
      mockPrisma.booking.findUnique.mockResolvedValue(null); // no duplicate
      mockPrisma.booking.create.mockResolvedValue(mockBooking);

      const result = await bookingsService.create(validDto);
      expect(result).toEqual(mockBooking);
    });

    // Rule 1: Service must exist
    it('should throw NotFoundException if service does not exist', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(null);

      await expect(bookingsService.create(validDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    // Rule 1: Service must be active
    it('should throw BadRequestException if service is inactive', async () => {
      mockPrisma.service.findUnique.mockResolvedValue({
        ...mockActiveService,
        isActive: false,
      });

      await expect(bookingsService.create(validDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    // Rule 2: Booking date cannot be in the past
    it('should throw BadRequestException for a past booking date', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockActiveService);

      await expect(
        bookingsService.create({
          ...validDto,
          bookingDate: futureDateString(-1),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    // Rule 3: Booking time cannot be in the past when booking today
    it('should throw BadRequestException for a past time on today\'s date', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockActiveService);
      const today = futureDateString(0);

      await expect(
        bookingsService.create({
          ...validDto,
          bookingDate: today,
          bookingTime: '00:01', // very early in the day — almost certainly in the past
        }),
      ).rejects.toThrow(BadRequestException);
    });

    // Rule 4: Prevent duplicate bookings
    it('should throw ConflictException for a duplicate slot', async () => {
      mockPrisma.service.findUnique.mockResolvedValue(mockActiveService);
      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking); // duplicate found

      await expect(bookingsService.create(validDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ── findOne ────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('should return a booking by ID', async () => {
      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking);

      const result = await bookingsService.findOne('booking-uuid-001');
      expect(result).toEqual(mockBooking);
    });

    it('should throw NotFoundException for non-existent booking', async () => {
      mockPrisma.booking.findUnique.mockResolvedValue(null);

      await expect(
        bookingsService.findOne('non-existent'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── updateStatus ────────────────────────────────────────────────────────
  describe('updateStatus()', () => {
    // Rule 5: CANCELLED → COMPLETED is blocked
    it('should throw BadRequestException when transitioning CANCELLED → COMPLETED', async () => {
      const cancelledBooking = {
        ...mockBooking,
        status: BookingStatus.CANCELLED,
      };
      mockPrisma.booking.findUnique.mockResolvedValue(cancelledBooking);

      await expect(
        bookingsService.updateStatus('booking-uuid-001', {
          status: BookingStatus.COMPLETED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update status from PENDING to CONFIRMED', async () => {
      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking);
      const confirmedBooking = { ...mockBooking, status: BookingStatus.CONFIRMED };
      mockPrisma.booking.update.mockResolvedValue(confirmedBooking);

      const result = await bookingsService.updateStatus('booking-uuid-001', {
        status: BookingStatus.CONFIRMED,
      });

      expect(result.status).toBe(BookingStatus.CONFIRMED);
    });

    it('should throw BadRequestException when setting the same status', async () => {
      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking); // PENDING

      await expect(
        bookingsService.updateStatus('booking-uuid-001', {
          status: BookingStatus.PENDING,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── cancel ─────────────────────────────────────────────────────────────
  describe('cancel()', () => {
    it('should cancel a PENDING booking', async () => {
      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking);
      const cancelledBooking = { ...mockBooking, status: BookingStatus.CANCELLED };
      mockPrisma.booking.update.mockResolvedValue(cancelledBooking);

      const result = await bookingsService.cancel('booking-uuid-001');
      expect(result.status).toBe(BookingStatus.CANCELLED);
    });

    it('should throw BadRequestException if already cancelled', async () => {
      const cancelledBooking = {
        ...mockBooking,
        status: BookingStatus.CANCELLED,
      };
      mockPrisma.booking.findUnique.mockResolvedValue(cancelledBooking);

      await expect(
        bookingsService.cancel('booking-uuid-001'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if booking is completed', async () => {
      const completedBooking = {
        ...mockBooking,
        status: BookingStatus.COMPLETED,
      };
      mockPrisma.booking.findUnique.mockResolvedValue(completedBooking);

      await expect(
        bookingsService.cancel('booking-uuid-001'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── findAll ────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('should return paginated bookings with service included', async () => {
      mockPrisma.$transaction.mockResolvedValue([[mockBooking], 1]);

      const query = {
        page: 1,
        limit: 10,
        skip: 0,
      } as any;

      const result = await bookingsService.findAll(query);

      expect(result.items).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });
  });
});
