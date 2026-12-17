import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { developerGuard } from './developer.policy.js';
import { createDeveloperRouter } from './developer.router.js';

export const requireDeveloperAccount = developerGuard(() => env.developer);
export const developerRouter = createDeveloperRouter({
  authenticate: requireAuth,
  account: () => env.developer,
  connection: () => ({ ...env.ecommerce, syncEnabled: env.inventorySync.enabled }),
  ping: async () => { await prisma.$transaction(async tx => { await tx.$queryRaw`SELECT 1 AS connected`; }, { maxWait: 2000, timeout: 3000 }); },
});
