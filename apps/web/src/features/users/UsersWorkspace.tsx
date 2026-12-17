import AccessMutationGate from '../access/AccessMutationGate'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router'
import UserRoles from '../access/UserRoles'
import { accessPath } from '../access/access.logic'
import { useAuthSession } from '../auth/useAuthSession'
import { usePermission } from '../commercial/commercial.hooks'
import { useRemoteResource } from '../../hooks/useRemoteResource'
import Pagination from '../commercial/Pagination'
import QueryFeedback from '../commercial/QueryFeedback'
import { accessService } from './access.service'
import { parseUser } from './access.logic'
import { identifier, record } from '../quotations/document.logic'
import { useSafeMutation } from '../quotations/useSafeMutation'
import UserForm from './UserForm'
import '../../pages/SalesPage.css'
import '../../pages/CommercialPage.css'
import '../purchases/purchases.css'
import '../quotations/workflows.css'
export default function UsersWorkspace(){const auth=useAuthSession();return auth?<Users key={auth.accessToken}/>:null}
function Users(){
 const auth=useAuthSession()!,company=auth.user.empresa.id,currentId=auth.user.id,{userId=''}=useParams(),navigate=useNavigate(),location=useLocation(),allowed=usePermission('USUARIOS.VER'),canWrite=usePermission('USUARIOS.GESTIONAR')
 const [page,setPage]=useState(1),[revision,setRevision]=useState(0),[mode,setMode]=useState<'view'|'edit'|'password'>('view'),[notice,setNotice]=useState(''),mutation=useSafeMutation()
 let valid=true;try{if(userId&&userId!=='new')identifier(userId)}catch{valid=false}
 const listLoad=useCallback((token:string,signal:AbortSignal)=>accessService.users(token,page,signal,company),[page,company]),detailLoad=useCallback((token:string,signal:AbortSignal)=>accessService.user(token,userId,signal,company),[userId,company])
 const list=useRemoteResource('users:'+page+':'+revision,allowed&&!userId,listLoad),detail=useRemoteResource('user:'+userId+':'+revision,allowed&&!!userId&&userId!=='new'&&valid,detailLoad),user=detail.data
 const canManage=canWrite&&user?.empresa_id===company
 function proposeUser(body:Record<string,unknown>,passwordOnly=false){
  if(!canWrite||mutation.blocked||user&&user.empresa_id!==company)return
  const creating=userId==='new',path=`/users${creating?'':'/'+userId}${passwordOnly?'/password':''}` as `/${string}`
  mutation.propose({path,method:creating?'POST':'PATCH',body,label:passwordOnly?'Confirmar cambio de contraseña':creating?'Confirmar alta de usuario':'Confirmar edición de usuario',review:<><p>Usuario: <strong>{String(body.username??user?.username)}</strong> · Empresa actual {company}</p>{!passwordOnly&&<><p>Nombre: {String(body.nombre)} {String(body.apellido??'')}</p><p>Correo: {String(body.email??'Sin correo')} · Teléfono: {String(body.telefono??'Sin teléfono')}</p><p>Estado: <strong>{body.activo?'Activo':'Inactivo'}</strong></p></>}<p>{passwordOnly?'Se cambiará la credencial del usuario seleccionado. No se mostrará ni conservará la contraseña en el resultado.':'Se actualizará su perfil y estado. La asignación de roles se realiza por separado.'}</p></>,check:value=>{
   if(passwordOnly){if(value!==undefined)throw new Error('Respuesta de contraseña fuera del contrato esperado.');return{id:userId}}
   const result=parseUser(value);if(result.empresa_id!==company||result.username!==body.username||!creating&&result.id!==userId||(['nombre','apellido','email','telefono','activo']as const).some(key=>key in body&&result[key]!==body[key]))throw new Error('Usuario confirmado distinto al solicitado.');return result
  },success:value=>{const result=record(value);setNotice('Operación de usuario confirmada.');setMode('view');setRevision(x=>x+1);navigate(accessPath('users',location.search,String(result.id)))}})
 }
 return <section><header className="access-subheading"><div><h2>Usuarios</h2><p>Perfiles y asignaciones de roles.</p></div>{!userId&&canWrite&&<Link className="sales-button" to={accessPath('users',location.search,'new')}>Crear usuario</Link>}</header>
 {!allowed?<p role="alert">No tienes permiso para consultar usuarios.</p>:<>{notice&&<p role="status" className="commercial-notice">{notice}</p>}<AccessMutationGate>{mutation.gate}</AccessMutationGate>
 {userId&&<Link className="sales-button sales-button--secondary" to={accessPath('users',location.search)}>Volver a usuarios</Link>}
 {userId==='new'?(canWrite?<UserForm company={company} currentId={currentId} passwordOnly={false} disabled={mutation.blocked} onCancel={()=>navigate(accessPath('users',location.search))} onReview={body=>proposeUser(body)}/>:<p role="alert">No tienes permiso para crear usuarios.</p>):userId?<>
 {!valid?<p role="alert">Ruta de usuario inválida.</p>:<><QueryFeedback resource={detail}/>{user&&<>
 <section className="commercial-panel"><h2>{user.nombre} {user.apellido}</h2><p>@{user.username} · Empresa {user.empresa_id} · {user.activo?'Activo':'Inactivo'} · {user.bloqueado?'Bloqueado':'Sin bloqueo'}</p><p>{user.email??'Sin correo'} · {user.telefono??'Sin teléfono'}</p><p>Último acceso: {user.ultimo_acceso??'Sin registro'}</p><button type="button" className="sales-button sales-button--secondary" onClick={()=>setRevision(x=>x+1)}>Actualizar usuario</button>
 {canManage&&<div className="commercial-actions"><button type="button" className="sales-button" disabled={mutation.blocked} onClick={()=>setMode('edit')}>Editar usuario</button><button type="button" className="sales-button sales-button--secondary" disabled={mutation.blocked} onClick={()=>setMode('password')}>Cambiar contraseña</button></div>}
 {user.empresa_id!==company&&<p>Este usuario pertenece a otra empresa. La edición está disponible para usuarios de la empresa actual.</p>}
 </section>
 {canManage&&mode!=='view'&&<UserForm key={user.id+mode+revision} user={user} company={company} currentId={currentId} passwordOnly={mode==='password'} disabled={mutation.blocked} onCancel={()=>setMode('view')} onReview={body=>proposeUser(body,mode==='password')}/>}
 <UserRoles key={user.id} user={user}/>
 </>}</>}
 </>:<><p className="sales-muted">Usuarios de la empresa actual. Los cambios de roles requieren confirmación.</p><QueryFeedback resource={list}/>{list.data&&<section className="commercial-panel"><div className="sales-table-scroll"><table className="sales-table access-table"><caption>Usuarios registrados</caption><thead><tr><th>Usuario</th><th>Nombre / contacto</th><th>Empresa</th><th>Estado</th><th>Detalle</th></tr></thead><tbody>{list.data.items.map(row=><tr key={row.id}><td>{row.username}</td><td>{row.nombre} {row.apellido}<small>{row.email??'Sin correo'}</small></td><td>{row.empresa_id}</td><td>{row.activo?'Activo':'Inactivo'}{row.bloqueado?' · Bloqueado':''}</td><td><Link to={accessPath('users',location.search,row.id)}>Ver usuario {row.username}</Link></td></tr>)}</tbody></table></div><Pagination {...list.data} onChange={setPage}/></section>}</>}
 </>}
 </section>
}
