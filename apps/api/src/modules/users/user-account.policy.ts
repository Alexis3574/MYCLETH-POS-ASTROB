import type {Prisma} from '../../generated/prisma/client.js';
import {UserScopeError} from './user.core.js';

// Se invoca dentro de la transacción de actualización y usa el mismo cerrojo
// de empresa que las asignaciones de roles para evitar dos bajas concurrentes.
export async function protectLastAdministrator(tx:Prisma.TransactionClient,empresaId:bigint,userId:bigint){
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'pos:access:'+empresaId.toString()},0))`;
  const target=await tx.usuario.findFirst({where:{id:userId,empresa_id:empresaId},select:{activo:true,bloqueado:true,usuario_rol:{where:{rol:{codigo:'ADMIN',activo:true}},select:{rol_id:true}}}});
  if(!target)throw new UserScopeError(404,'Usuario no encontrado.');
  if(target.activo&&!target.bloqueado&&target.usuario_rol.length){
    const others=await tx.usuario.count({where:{empresa_id:empresaId,id:{not:userId},activo:true,bloqueado:false,usuario_rol:{some:{rol:{codigo:'ADMIN',activo:true}}}}});
    if(others===0)throw new UserScopeError(409,'La empresa debe conservar un administrador activo.');
  }
}
