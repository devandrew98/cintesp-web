import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { AdminShell } from '@/components/admin/AdminShell'
import { RelatorioModeloForm } from '@/components/relatorios/RelatorioModeloForm'
import { listarUsuarios } from '@/data/api'
import { listarEnviosRelatorio, listarModelosRelatorio } from '@/data/relatorios'
import { usePermissoes } from '@/hooks/usePermissoes'

/** Administração > Relatórios > um relatório > Editar (mesmo montador, sem perder respostas já enviadas). */
export function AdminRelatorioEditarPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { perfil } = usePermissoes()
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })
  const { data: modelos = [], isLoading } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [] } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })
  const modelo = modelos.find((m) => m.id === id)
  const temRespostas = envios.some((e) => e.modeloId === id && e.status === 'enviado')

  return (
    <AdminShell>
      <Link to={`/admin/relatorios/${id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Voltar ao relatório
      </Link>
      <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-white">Editar relatório</h2>
      {isLoading ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
      ) : !modelo ? (
        <p className="text-slate-500">Relatório não encontrado.</p>
      ) : (
        perfil && (
          <RelatorioModeloForm
            key={modelo.id}
            modelo={modelo}
            travarExistentes={temRespostas}
            pesquisadores={usuarios}
            adminId={perfil.id}
            onFeito={(mid) => navigate(`/admin/relatorios/${mid}`)}
            onCancelar={() => navigate(`/admin/relatorios/${modelo.id}`)}
          />
        )
      )}
    </AdminShell>
  )
}
