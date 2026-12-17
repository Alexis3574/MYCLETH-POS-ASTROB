import { useRemoteResource } from '../../hooks/useRemoteResource'
import { developerService } from './developer.service'

export function useDeveloperAccess() {
  const resource = useRemoteResource('developer-access', true, developerService.access)
  return { ...resource, allowed: resource.status === 'success' && resource.data === true }
}
