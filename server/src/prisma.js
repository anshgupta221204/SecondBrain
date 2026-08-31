import { PrismaClient } from '@prisma/client';

// Initialize a single reusable Prisma client instance
const prisma = new PrismaClient();

export default prisma;
