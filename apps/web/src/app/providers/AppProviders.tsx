import type {ReactNode} from 'react'
import RuntimePreferencesProvider from '../../features/company/RuntimePreferencesProvider'
export default function AppProviders({children}:{children:ReactNode}){return <RuntimePreferencesProvider>{children}</RuntimePreferencesProvider>}
