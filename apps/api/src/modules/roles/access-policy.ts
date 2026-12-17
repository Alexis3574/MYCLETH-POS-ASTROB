import type { RequestHandler } from 'express';
export interface AccessActor { empresaId: bigint; userId: bigint }
export class AccessPolicyError extends Error { constructor(public status: number, message: string) { super(message); } }
export const parseAccessId = (value: unknown): bigint | null => typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n ? BigInt(value) : null;
export function globalRoleGuard(dependencies: { isDeveloper: (actor: AccessActor) => boolean; ownsRole: (actor: AccessActor, roleId: bigint) => Promise<boolean> }): RequestHandler {
  return async (req, res, next) => {
    if (!req.auth) { res.status(401).json({ok:false,message:'Autenticación requerida.'}); return; }
    if (!dependencies.isDeveloper(req.auth)) { res.status(403).json({ok:false,message:'Los roles y permisos globales solo pueden modificarse desde la cuenta de desarrollo autorizada.'}); return; }
    const raw=req.params.roleId??req.params.id;
    if(raw!==undefined){const roleId=parseAccessId(raw);if(!roleId){res.status(400).json({ok:false,message:'Identificador de rol inválido.'});return;}
      try { if(await dependencies.ownsRole(req.auth,roleId)){res.status(409).json({ok:false,message:'No puedes modificar los roles que sostienen tu propia sesión.'});return;} } catch{res.status(503).json({ok:false,message:'No se pudo verificar el alcance administrativo.'});return;}
    }
    next();
  };
}
