import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export const PASSWORD = 'Password123!';

export const USERS = {
  admin: 'admin@cloudops.com',
  devops: 'devops@cloudops.com',
  viewer: 'viewer@cloudops.com',
};

export interface TestApp {
  app: INestApplication<App>;
  prisma: PrismaService;
  tokens: {
    admin: string;
    devops: string;
    viewer: string;
  };
}

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  const prisma = moduleRef.get(PrismaService);
  await resetDatabase(prisma);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  await prisma.user.createMany({
    data: [
      { email: USERS.admin, name: 'Admin User', role: 'ADMIN', passwordHash },
      { email: USERS.devops, name: 'DevOps User', role: 'DEVOPS', passwordHash },
      { email: USERS.viewer, name: 'Viewer User', role: 'VIEWER', passwordHash },
    ],
  });

  const jwt = moduleRef.get(JwtService);
  const users = await prisma.user.findMany({
    where: { email: { in: Object.values(USERS) } },
  });
  const tokens = Object.fromEntries(
    users.map((user) => [
      user.role.toLowerCase(),
      jwt.sign({ sub: user.id, email: user.email, role: user.role }),
    ]),
  ) as TestApp['tokens'];

  return { app, prisma, tokens };
}

export async function closeTestApp(ctx: TestApp): Promise<void> {
  await ctx.app.close();
  await ctx.prisma.$disconnect();
}

export function as(app: INestApplication<App>, token?: string) {
  const withAuth = <T extends { set(name: string, value: string): T }>(test: T): T =>
    token ? test.set('Authorization', `Bearer ${token}`) : test;

  return {
    get: (url: string) => withAuth(request(app.getHttpServer()).get(url)),
    post: (url: string, body?: string | object) =>
      withAuth(request(app.getHttpServer()).post(url).send(body)),
    patch: (url: string, body?: string | object) =>
      withAuth(request(app.getHttpServer()).patch(url).send(body)),
    delete: (url: string) =>
      withAuth(request(app.getHttpServer()).delete(url)),
  };
}

async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.alert.deleteMany();
  await prisma.alertRule.deleteMany();
  await prisma.metric.deleteMany();
  await prisma.application.deleteMany();
  await prisma.environment.deleteMany();
  await prisma.server.deleteMany();
  await prisma.projectAssignment.deleteMany();
  await prisma.project.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();
}