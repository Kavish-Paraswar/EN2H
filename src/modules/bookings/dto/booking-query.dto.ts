import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { BookingStatus } from '../../../common/enums/booking-status.enum';

type SortField = 'bookingDate' | 'createdAt' | 'price';
type SortOrder = 'asc' | 'desc';

/**
 * BookingQueryDto supports:
 * - Pagination (page, limit)
 * - Filtering (status, date, serviceId)
 * - Search (customerName, email, phone)
 * - Sorting (bookingDate, createdAt, price)
 */
export class BookingQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: BookingStatus,
    description: 'Filter bookings by status',
  })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({
    example: '2026-07-15',
    description: 'Filter bookings by date (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Filter bookings by service ID',
  })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiPropertyOptional({
    description: 'Search by customer name, email, or phone (case-insensitive)',
    example: 'Jane',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['bookingDate', 'createdAt', 'price'],
    default: 'createdAt',
  })
  @IsOptional()
  @IsString()
  sortBy?: SortField;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsString()
  sortOrder?: SortOrder;
}
