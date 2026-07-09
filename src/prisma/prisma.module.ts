import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * PrismaModule is marked @Global so it is available everywhere
 * without being imported in every feature module.
 * This keeps feature modules clean while ensuring a single
 * PrismaClient connection pool is shared across the application.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
