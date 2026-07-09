import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({
    example: 'Jane Smith',
    description: 'Full name of the customer',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customerName: string;

  @ApiProperty({
    example: 'jane.smith@example.com',
    description: 'Customer email address',
  })
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  customerEmail: string;

  @ApiProperty({
    example: '+1-555-0123',
    description: 'Customer phone number',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  customerPhone: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'UUID of the service to book',
  })
  @IsUUID()
  @IsNotEmpty()
  serviceId: string;

  @ApiProperty({
    example: '2026-07-15',
    description: 'Booking date in YYYY-MM-DD format (cannot be in the past)',
  })
  @IsDateString()
  @IsNotEmpty()
  bookingDate: string;

  @ApiProperty({
    example: '14:30',
    description: 'Booking time in HH:MM (24-hour) format',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'bookingTime must be in HH:MM (24-hour) format, e.g. "14:30"',
  })
  bookingTime: string;

  @ApiProperty({
    example: 'Please use the side entrance.',
    description: 'Optional notes for the service provider',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
