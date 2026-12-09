import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AdminShell } from '@/components/admin/AdminShell'
import { RelatorioModeloForm } from '@/components/relatorios/RelatorioModeloForm'
import { listarUsuarios } from '@/data/api'
import { usePermissoes } from '@/hooks/usePermissoes'

/** Administração > Relatórios > Novo: monta o formulário numa página inteira. */
export function AdminRelatorioNovoPage() {
  const navigate = useNavigate()
  const { perfil } = usePermissoes()
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })

  return (
    <AdminShell>
      <Link to="/admin/relatorios" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Relatórios
      </Link>
      <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-white">Novo relatório</h2>
      {perfil && (
        <RelatorioModeloForm
          pesquisadores={usuarios}
          adminId={perfil.id}
          onFeito={(id) => navigate(`/admin/relatorios/${id}`)}
          onCancelar={() => navigate('/admin/relatorios')}
        />
      )}
    </AdminShell>
  )
}
