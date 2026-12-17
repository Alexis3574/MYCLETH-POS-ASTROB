export default function AccessSwitch({ checked, label, disabled = false, onChange, assigned = false }: { checked: boolean; label: string; disabled?: boolean; onChange?: () => void; assigned?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled || !onChange} className="access-switch" onClick={onChange}>
    <span className="access-switch-track" aria-hidden="true"><span /></span>
    <span aria-hidden="true">{assigned ? checked ? 'Asignado' : 'Sin asignar' : checked ? 'Activado' : 'Desactivado'}</span>
  </button>
}
