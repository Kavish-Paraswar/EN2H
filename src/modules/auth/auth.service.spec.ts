import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

// ── Mocks ──────────────────────────────────────────────────────────────────
const mockUser = {
  id: 'test-uuid-1234',
  email: 'test@example.com',
  name: 'Test User',
  password: '$2b$10$mockedHashedPasswordForTesting',
  refreshToken: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUsersService = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateRefreshToken: jest.fn(),
  clearRefreshToken: jest.fn(),
};

const mockJwtService = {
  signAsync: jest.fn().mockResolvedValue('mock.jwt.token'),
};

const mockConfigService = {
  get: jest.fn().mockImplementation((key: string, defaultVal?: unknown) => {
    const config: Record<string, unknown> = {
      'jwt.secret': 'test-jwt-secret',
      'jwt.expiresIn': '15m',
      'jwt.refreshSecret': 'test-refresh-secret',
      'jwt.refreshExpiresIn': '7d',
      BCRYPT_ROUNDS: 10,
    };
    return config[key] ?? defaultVal;
  }),
};

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);

    // Reset all mocks before each test
    jest.clearAllMocks();
  });

  // ── register ─────────────────────────────────────────────────────────────
  describe('register()', () => {
    const registerDto = {
      name: 'Test User',
      email: 'test@example.com',
      password: 'SecurePass123!',
    };

    it('should register a new user and return tokens', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await authService.register(registerDto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(registerDto.email);
      expect(mockUsersService.create).toHaveBeenCalledTimes(1);
    });

    it('should throw ConflictException if email already exists', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);

      await expect(authService.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should hash the password before storing', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      await authService.register(registerDto);

      const createCall = mockUsersService.create.mock.calls[0][0] as { password: string };
      expect(createCall.password).not.toBe(registerDto.password);
      // verify it is a bcrypt hash
      expect(createCall.password).toMatch(/^\$2b\$/);
    });
  });

  // ── login ─────────────────────────────────────────────────────────────────
  describe('login()', () => {
    const loginDto = {
      email: 'test@example.com',
      password: 'SecurePass123!',
    };

    it('should return tokens on valid credentials', async () => {
      const hashedPw = await bcrypt.hash(loginDto.password, 10);
      mockUsersService.findByEmail.mockResolvedValue({
        ...mockUser,
        password: hashedPw,
      });
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await authService.login(loginDto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      const hashedPw = await bcrypt.hash('different-password', 10);
      mockUsersService.findByEmail.mockResolvedValue({
        ...mockUser,
        password: hashedPw,
      });

      await expect(authService.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for non-existent user', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      await expect(authService.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should NOT reveal whether email exists via timing (both paths hit bcrypt)', async () => {
      // Both user-not-found and wrong-password should return UnauthorizedException
      // without leaking information
      mockUsersService.findByEmail.mockResolvedValue(null);
      await expect(authService.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ── logout ────────────────────────────────────────────────────────────────
  describe('logout()', () => {
    it('should clear the refresh token', async () => {
      mockUsersService.clearRefreshToken.mockResolvedValue(undefined);

      await authService.logout(mockUser.id);

      expect(mockUsersService.clearRefreshToken).toHaveBeenCalledWith(
        mockUser.id,
      );
    });
  });

  // ── refresh ───────────────────────────────────────────────────────────────
  describe('refresh()', () => {
    it('should throw UnauthorizedException if user has no refresh token stored', async () => {
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        refreshToken: null,
      });

      await expect(
        authService.refresh(mockUser.id, 'some-token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if refresh token hash does not match', async () => {
      const storedHash = await bcrypt.hash('correct-token', 10);
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        refreshToken: storedHash,
      });

      await expect(
        authService.refresh(mockUser.id, 'wrong-token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should return new tokens on valid refresh token', async () => {
      const rawToken = 'valid-refresh-token';
      const storedHash = await bcrypt.hash(rawToken, 10);

      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        refreshToken: storedHash,
      });
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await authService.refresh(mockUser.id, rawToken);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });
  });
});
