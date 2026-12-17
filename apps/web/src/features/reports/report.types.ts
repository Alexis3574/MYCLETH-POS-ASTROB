export type ReportKind = 'ventas' | 'devoluciones' | 'compras' | 'inventario' | 'existencias' | 'caja'
export type FilterName = 'fecha_desde' | 'fecha_hasta' | 'sucursal_id' | 'almacen_id' | 'producto_id' | 'proveedor_id' | 'sesion_caja_id' | 'folio' | 'estado' | 'condicion_pago' | 'tipo'
export type ReportFilters = Record<FilterName, string>
export type CellKind = 'text' | 'id' | 'money' | 'quantity' | 'cost' | 'date' | 'boolean'
export interface ReportColumn { key: string; label: string; kind: CellKind; nullable?: boolean }
export interface ReportDefinition { label: string; description: string; permission: string; filters: FilterName[]; states?: string[]; movements?: string[]; columns: ReportColumn[] }
export type ReportRow = Record<string, string | boolean | null>
export interface ReportPage {
  tipo: ReportKind
  moneda: string | null
  sucursal_id: string | null
  periodo: { fecha_desde: string; fecha_hasta: string; zona_horaria: string } | null
  data: ReportRow[]
  pagination: { page: number; limit: number; total: number; total_pages: number }
  total_exportacion: null
}
export interface ReportQuery { filters: ReportFilters; page: number; limit: number }
