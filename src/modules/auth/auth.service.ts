import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from '../../common/interfaces/jwt-payload.interface';
import { User } from '@prisma/client';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: {
    id: string;
    name: string;
    email: string;
  };
}

/**
 * AuthService encapsulates all authentication business logic:
 * registration, login, token generation, token rotation, and logout.
 *
 * Refresh tokens are stored as bcrypt hashes — never plaintext —
 * mitigating exposure risk if the database is compromised.
 */
@Injectable()
export class AuthService {
  private readonly bcryptRounds: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.bcryptRounds = this.configService.get<number>('BCRYPT_ROUNDS', 12);
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, this.bcryptRounds);
    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      password: hashedPassword,
    });

    const tokens = await this.generateAndStoreTokens(user);
    return this.buildAuthResponse(user, tokens);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findByEmail(dto.email);

    // Constant-time comparison regardless of user existence — prevents timing attacks
    const passwordMatch = user
      ? await bcrypt.compare(dto.password, user.password)
      : await bcrypt.compare(dto.password, '$2b$12$invalidhashforconstanttimex');

    if (!user || !passwordMatch) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const tokens = await this.generateAndStoreTokens(user);
    return this.buildAuthResponse(user, tokens);
  }

  async refresh(
    userId: string,
    rawRefreshToken: string,
  ): Promise<AuthTokens> {
    const user = await this.usersService.findById(userId);

    if (!user.refreshToken) {
      throw new UnauthorizedException('No active session found. Please log in again.');
    }

    const tokenMatches = await bcrypt.compare(
      rawRefreshToken,
      user.refreshToken,
    );

    if (!tokenMatches) {
      // Potential token reuse attack — invalidate all sessions
      await this.usersService.clearRefreshToken(user.id);
      throw new UnauthorizedException(
        'Refresh token invalid or already used. Please log in again.',
      );
    }

    // Rotation: generate new pair and store new hash
    const tokens = await this.generateAndStoreTokens(user);
    return tokens;
  }

  async logout(userId: string): Promise<void> {
    await this.usersService.clearRefreshToken(userId);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private async generateAndStoreTokens(user: User): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: user.id, email: user.email };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.secret'),
        // Cast required: @nestjs/jwt uses ms.StringValue type for expiresIn
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expiresIn: this.configService.get<string>('jwt.expiresIn', '15m') as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expiresIn: this.configService.get<string>(
          'jwt.refreshExpiresIn',
          '7d',
        ) as any,
      }),
    ]);

    // Store hashed refresh token — never store plaintext
    const hashedRefreshToken = await bcrypt.hash(
      refreshToken,
      this.bcryptRounds,
    );
    await this.usersService.updateRefreshToken(user.id, hashedRefreshToken);

    return { accessToken, refreshToken };
  }

  private buildAuthResponse(user: User, tokens: AuthTokens): AuthResponse {
    return {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }
}
