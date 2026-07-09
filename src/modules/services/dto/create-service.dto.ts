import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateServiceDto {
  @ApiProperty({
    example: 'Deep Tissue Massage',
    description: 'Name of the service',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiProperty({
    example: 'A 60-minute therapeutic massage targeting deep muscle tissue.',
    description: 'Detailed description of the service',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description: string;

  @ApiProperty({
    example: 60,
    description: 'Duration of the service in minutes (must be positive)',
    minimum: 1,
  })
  @IsNumber()
  @IsPositive()
  @Min(1)
  duration: number;

  @ApiProperty({
    example: 120.00,
    description: 'Price of the service in the default currency (must be positive)',
    minimum: 0.01,
  })
  @IsNumber()
  @IsPositive()
  price: number;

  @ApiProperty({
    example: true,
    description: 'Whether the service is available for booking',
    default: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
