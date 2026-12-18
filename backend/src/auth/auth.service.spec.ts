import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

describe('AuthService', () => {
  // Fake Prisma and JWT: no database, no real signing.
  const prisma = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  };
  const jwt = { sign: vi.fn() };

  let service: AuthService;
  let passwordHash: string;

  // Cost 4 keeps the hashing fast in tests (production uses 10).
  beforeAll(async () => {
    passwordHash = await bcrypt.hash('Password123!', 4);
  });

  beforeEach(() => {
    vi.resetAllMocks();
    jwt.sign.mockReturnValue('signed.token');
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
    );
  });

  describe('register', () => {
    const dto: RegisterDto = {
      email: 'new@cloudops.com',
      name: 'New User',
      password: 'StrongPass123',
    } as RegisterDto;

    const createdUser = {
      id: 7,
      email: 'new@cloudops.com',
      name: 'New User',
      role: 'VIEWER',
      passwordHash: 'stored-hash',
    };

    it('creates the user and returns a token', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.register(dto);

      expect(result.accessToken).toBe('signed.token');
      expect(result.user).toEqual({
        id: 7,
        email: 'new@cloudops.com',
        name: 'New User',
        role: 'VIEWER',
      });
      expect(jwt.sign).toHaveBeenCalledWith({
        sub: 7,
        email: 'new@cloudops.com',
        role: 'VIEWER',
      });
    });

    it('stores a bcrypt hash, never the plain password', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(createdUser);

      await service.register(dto);

      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data.passwordHash).not.toBe(dto.password);
      expect(await bcrypt.compare(dto.password, data.passwordHash)).toBe(true);
    });

    it('ignores a role sent in the request (no self-promotion to ADMIN)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(createdUser);

      const maliciousDto: RegisterDto & { role: string } = {
        email: dto.email,
        name: dto.name,
        password: dto.password,
        role: 'ADMIN',
      };
      await service.register(maliciousDto);

      const data = prisma.user.create.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('role');
    });

    it('does not leak passwordHash in the response', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(createdUser);

      const result = await service.register(dto);

      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('rejects an email that is already used', async () => {
      prisma.user.findUnique.mockResolvedValue(createdUser);

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    const dto: LoginDto = {
      email: 'sara@cloudops.com',
      password: 'Password123!',
    } as LoginDto;

    const storedUser = () => ({
      id: 3,
      email: 'sara@cloudops.com',
      name: 'Sara',
      role: 'DEVOPS',
      passwordHash,
    });

    it('returns a token for valid credentials', async () => {
      prisma.user.findUnique.mockResolvedValue(storedUser());

      const result = await service.login(dto);

      expect(result.accessToken).toBe('signed.token');
      expect(result.user).toEqual({
        id: 3,
        email: 'sara@cloudops.com',
        name: 'Sara',
        role: 'DEVOPS',
      });
      expect(jwt.sign).toHaveBeenCalledWith({
        sub: 3,
        email: 'sara@cloudops.com',
        role: 'DEVOPS',
      });
    });

    it('does not leak passwordHash in the response', async () => {
      prisma.user.findUnique.mockResolvedValue(storedUser());

      const result = await service.login(dto);

      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('rejects an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('rejects a wrong password with the same message as an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(storedUser());

      await expect(
        service.login({ email: dto.email, password: 'WrongPassword!' }),
      ).rejects.toThrow('Invalid credentials');
      expect(jwt.sign).not.toHaveBeenCalled();
    });
  });

  describe('me', () => {
    it('loads the profile by id without the password hash', async () => {
      const profile = {
        id: 3,
        email: 'sara@cloudops.com',
        name: 'Sara',
        role: 'DEVOPS',
        createdAt: new Date(),
      };
      prisma.user.findUniqueOrThrow.mockResolvedValue(profile);

      const result = await service.me(3);

      expect(result).toEqual(profile);
      const args = prisma.user.findUniqueOrThrow.mock.calls[0][0];
      expect(args.where).toEqual({ id: 3 });
      expect(args.select).not.toHaveProperty('passwordHash');
    });
  });
});