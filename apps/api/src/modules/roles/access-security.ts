import { prisma } from '../../lib/prisma.js';
import { env } from '../../config/env.js';
import { isDeveloper } from '../developer/developer.policy.js';
import { globalRoleGuard, type AccessActor } from './access-policy.js';
export const isGlobalAccessAdministrator=(actor:AccessActor)=>isDeveloper(actor,env.developer);
export function canModifyAccount(actor:AccessActor,target:bigint){return !(env.developer.companyId===actor.empresaId.toString()&&env.developer.userId===target.toString())||isGlobalAccessAdministrator(actor);}
export const requireGlobalAccessAdministrator=globalRoleGuard({isDeveloper:isGlobalAccessAdministrator,ownsRole:async(actor,roleId)=>!!await prisma.usuario_rol.findUnique({where:{usuario_id_rol_id:{usuario_id:actor.userId,rol_id:roleId}},select:{usuario_id:true}})});
