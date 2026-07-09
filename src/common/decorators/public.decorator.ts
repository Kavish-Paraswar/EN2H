import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * @Public() — marks a route as publicly accessible,
 * bypassing the global JwtAuthGuard.
 *
 * Usage:
 *   @Public()
 *   @Post('register')
 *   register(@Body() dto: RegisterDto) { ... }
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
