import { PartialType } from '@nestjs/swagger';
import { CreateServiceDto } from './create-service.dto';

/**
 * UpdateServiceDto extends CreateServiceDto with all fields optional.
 * PartialType from @nestjs/swagger preserves Swagger decorators.
 */
export class UpdateServiceDto extends PartialType(CreateServiceDto) {}
