import { pageSizeFor } from '../company/runtime.cache'
import { getData } from '../quotations/document.service'
import { parseCompany,parseOrgPage,parseSetting } from './company.logic'
import type { OrgKind,SettingKey } from './company.logic'
export const companyService={
  async company(token:string,company:string,signal:AbortSignal){return parseCompany(await getData('/organization/company',token,signal),company)},
  async organization(token:string,kind:OrgKind,company:string,page:number,q:string,active:string,signal:AbortSignal){
    if(!Number.isSafeInteger(page)||page<1||page>1000000||q.length>120||!['','true','false'].includes(active))throw Error('Filtros de organización no válidos.')
    const params=new URLSearchParams({page:String(page),pageSize:String(pageSizeFor(token))});if(q.trim())params.set('q',q.trim());if(active)params.set('activo',active)
    return parseOrgPage(await getData(`/organization/${kind}?${params}`,token,signal),kind,company,page,pageSizeFor(token))
  },
  async setting(token:string,key:SettingKey,signal:AbortSignal){return parseSetting(await getData(`/company-settings/${key}`,token,signal),key)},
}
