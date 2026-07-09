import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { JwtPayload } from '../../../common/interfaces/jwt-payload.interface';
import type { User } from '@prisma/client';

/**
 * JwtStrategy validates the Bearer token on every protected request.
 * The validated user object is attached to request.user by Passport.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // Joi validation guarantees this is set at startup — non-null assertion is safe
      secretOrKey: configService.get<string>('jwt.secret')!,
    });
  }

  async validate(payload: JwtPayload): Promise<Omit<User, 'password' | 'refreshToken'>> {
    const user = await this.usersService.findById(payload.sub);
    // Return user without sensitive fields — this becomes request.user
    const { password: _pw, refreshToken: _rt, ...safeUser } = user;
    return safeUser;
  }
}
