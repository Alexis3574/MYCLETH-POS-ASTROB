import type { RequestHandler } from 'express';

export interface DeveloperAccount { companyId: string; userId: string }
export interface DeveloperActor { empresaId: bigint; userId: bigint }
const validId = (value: string) => /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
export function isDeveloper(actor: DeveloperActor | undefined, account: DeveloperAccount): boolean {
  return !!actor && validId(account.companyId) && validId(account.userId) && actor.empresaId.toString() === account.companyId && actor.userId.toString() === account.userId;
}
export function developerGuard(account: () => DeveloperAccount): RequestHandler {
  return (req, res, next) => {
    if (!isDeveloper(req.auth, account())) {
      res.status(req.auth ? 403 : 401).json({ ok: false, code: 'DEVELOPER_FORBIDDEN', message: 'Diagnóstico no disponible para esta cuenta.' });
      return;
    }
    next();
  };
}
