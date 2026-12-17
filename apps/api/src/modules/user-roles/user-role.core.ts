import type { Prisma } from '../../generated/prisma/client.js';
import { AccessPolicyError, type AccessActor } from '../roles/access-policy.js';
type Tx=Prisma.TransactionClient;
interface Dependencies { transaction:<T>(operation:(tx:Tx)=>Promise<T>)=>Promise<T>; isDeveloper:(actor:AccessActor)=>boolean; canModifyAccount:(actor:AccessActor,target:bigint)=>boolean }
export function createUserRoleService(dependencies:Dependencies){
  async function target(tx:Tx,actor:AccessActor,id:bigint){const user=await tx.usuario.findFirst({where:{id,empresa_id:actor.empresaId},select:{id:true,activo:true,bloqueado:true}});if(!user)throw Error('USER_NOT_FOUND');return user;}
  async function change(actor:AccessActor,userId:bigint,roleId:bigint,remove:boolean){return dependencies.transaction(async tx=>{
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'pos:access:'+actor.empresaId.toString()},0))`;
    const targetUser=await target(tx,actor,userId);
    if(userId===actor.userId)throw new AccessPolicyError(409,'No puedes cambiar tus propios roles.');
    if(!dependencies.canModifyAccount(actor,userId))throw new AccessPolicyError(403,'La cuenta de desarrollo solo puede ser administrada por su titular.');
    const role=await tx.rol.findUnique({where:{id:roleId},include:{rol_permiso:{select:{permiso_id:true}}}});
    if(!role)throw Error('ROLE_NOT_FOUND');
    const actorRoles=await tx.usuario_rol.findMany({where:{usuario_id:actor.userId,rol:{activo:true}},select:{rol:{select:{codigo:true,rol_permiso:{select:{permiso_id:true}}}}}});
    const admin=dependencies.isDeveloper(actor)||actorRoles.some(row=>row.rol.codigo==='ADMIN');
    if(role.codigo==='ADMIN'&&!admin)throw new AccessPolicyError(403,'No puedes administrar el rol Administrador sin ese alcance.');
    if(!remove){if(!role.activo)throw Error('ROLE_INACTIVE');const held=new Set(actorRoles.flatMap(row=>row.rol.rol_permiso.map(item=>item.permiso_id.toString())));if(!dependencies.isDeveloper(actor)&&role.rol_permiso.some(item=>!held.has(item.permiso_id.toString())))throw new AccessPolicyError(403,'El rol concede accesos que tu cuenta no puede delegar.');}
    const existing=await tx.usuario_rol.findUnique({where:{usuario_id_rol_id:{usuario_id:userId,rol_id:roleId}}});
    if(remove){if(!existing)throw Error('USER_ROLE_NOT_FOUND');if(role.codigo==='ADMIN'&&targetUser.activo&&!targetUser.bloqueado&&await tx.usuario_rol.count({where:{rol_id:roleId,usuario:{empresa_id:actor.empresaId,activo:true,bloqueado:false}}})<=1)throw new AccessPolicyError(409,'La empresa debe conservar un administrador activo.');await tx.usuario_rol.delete({where:{usuario_id_rol_id:{usuario_id:userId,rol_id:roleId}}});return{usuario_id:userId.toString(),rol_id:roleId.toString()};}
    if(existing)throw Error('USER_ROLE_ALREADY_EXISTS');
    await tx.usuario_rol.create({data:{usuario_id:userId,rol_id:roleId}});
    return{usuario_id:userId.toString(),rol:{id:role.id.toString(),codigo:role.codigo,nombre:role.nombre,activo:role.activo}};
  });}
  return{
    getByUser:(actor:AccessActor,userId:bigint)=>dependencies.transaction(async tx=>{await target(tx,actor,userId);const rows=await tx.usuario_rol.findMany({where:{usuario_id:userId},orderBy:{rol_id:'asc'},include:{rol:{include:{_count:{select:{rol_permiso:true}}}}}});return rows.map(row=>({id:row.rol.id.toString(),codigo:row.rol.codigo,nombre:row.rol.nombre,descripcion:row.rol.descripcion,activo:row.rol.activo,permisos_asignados:row.rol._count.rol_permiso}));}),
    assign:(actor:AccessActor,userId:bigint,roleId:bigint)=>change(actor,userId,roleId,false),
    remove:(actor:AccessActor,userId:bigint,roleId:bigint)=>change(actor,userId,roleId,true),
  };
}
