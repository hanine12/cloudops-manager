// Runs after "prisma migrate deploy". It seeds only an EMPTY database, so
// restarting the stack never creates duplicate users or data.
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

try {
  const users = await prisma.user.count();
  if (users === 0) {
    console.log('Empty database: running the seed...');
    await prisma.$disconnect();
    execSync('npm run seed', { stdio: 'inherit' });
  } else {
    console.log(`Database already has ${users} user(s): seed skipped.`);
  }
} finally {
  await prisma.$disconnect();
}