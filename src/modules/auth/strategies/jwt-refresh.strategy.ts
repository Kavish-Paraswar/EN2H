import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { JwtRefreshPayload } from '../../../common/interfaces/jwt-payload.interface';

/**
 * JwtRefreshStrategy validates the refresh token from the request body.
 * It passes the raw token through to the service for hash comparison.
 */
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromBodyField('refreshToken'),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.refreshSecret')!,
      passReqToCallback: true,
    });
  }

  validate(
    req: Request,
    payload: JwtRefreshPayload,
  ): JwtRefreshPayload & { rawRefreshToken: string } {
    const body = req.body as { refreshToken: string };
    const rawRefreshToken = body.refreshToken;
    return { ...payload, rawRefreshToken };
  }
}
