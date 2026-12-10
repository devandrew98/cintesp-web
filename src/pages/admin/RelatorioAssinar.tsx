import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { AdminShell } from '@/components/admin/AdminShell'
import { RevisarAssinarRelatorio } from '@/components/relatorios/RevisarAssinarRelatorio'
import { listarUsuarios } from '@/data/api'
import { listarEnviosRelatorio, listarModelosRelatorio } from '@/data/relatorios'
import { usePermissoes } from '@/hooks/usePermissoes'

/** Administração/coordenação: revisa a resposta de um pesquisador e assina por cima (linha da direita). */
export function AdminRelatorioAssinarPage() {
  const { id, envioId } = useParams()
  const navigate = useNavigate()
  const { perfil } = usePermissoes()
  const { data: modelos = [], isLoading: l1 } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [], isLoading: l2 } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })

  const modelo = modelos.find((m) => m.id === id)
  const envio = envios.find((e) => e.id === envioId && e.modeloId === id)
  const voltar = `/admin/relatorios/${id}`

  return (
    <AdminShell>
      <Link to={voltar} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Voltar ao relatório
      </Link>
      {l1 || l2 ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
      ) : !modelo || !envio || !perfil || envio.status !== 'enviado' ? (
        <p className="text-slate-500">Envio não encontrado ou ainda não enviado pelo pesquisador.</p>
      ) : (
        <>
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-white">
            Revisar e assinar — {usuarios.find((u) => u.id === envio.pesquisadorId)?.nome ?? envio.pesquisadorNome ?? 'pesquisador'}
          </h2>
          <div className="mx-auto max-w-4xl">
            <RevisarAssinarRelatorio
              modelo={modelo}
              envio={{ ...envio, pesquisadorNome: envio.pesquisadorNome ?? usuarios.find((u) => u.id === envio.pesquisadorId)?.nome }}
              quem="final"
              usuario={perfil}
              onConcluido={() => navigate(voltar)}
              onCancelar={() => navigate(voltar)}
            />
          </div>
        </>
      )}
    </AdminShell>
  )
}
