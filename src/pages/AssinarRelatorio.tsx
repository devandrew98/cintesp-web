import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { RevisarAssinarRelatorio } from '@/components/relatorios/RevisarAssinarRelatorio'
import { listarUsuarios } from '@/data/api'
import { listarEnviosRelatorio, listarModelosRelatorio } from '@/data/relatorios'
import { usePermissoes } from '@/hooks/usePermissoes'

/** O pesquisador revisa o relatório que enviou e o assina com a assinatura do CINTESP. */
export function AssinarRelatorioPage() {
  const { envioId } = useParams()
  const navigate = useNavigate()
  const { perfil } = usePermissoes()
  const { data: modelos = [], isLoading: l1 } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [], isLoading: l2 } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })

  const envio = envios.find((e) => e.id === envioId && e.pesquisadorId === perfil?.id)
  const modelo = modelos.find((m) => m.id === envio?.modeloId)

  if (l1 || l2) return <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-brand-600" />
  if (!modelo || !envio || !perfil || envio.status !== 'enviado' || envio.assinadoFinal) {
    return (
      <div>
        <PageHeader title="Relatório" subtitle="Não é possível assinar este relatório (não encontrado, ainda não enviado ou já finalizado)." />
        <Link to="/assinar-documentos" className="text-brand-600 underline">
          Voltar
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/assinar-documentos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Assinaturas e Relatórios
      </Link>
      <PageHeader title={`Revisar e assinar — ${modelo.titulo}`} />
      <RevisarAssinarRelatorio
        modelo={modelo}
        envio={{ ...envio, pesquisadorNome: envio.pesquisadorNome ?? usuarios.find((u) => u.id === perfil.id)?.nome ?? perfil.nome }}
        quem="pesquisador"
        usuario={perfil}
        onConcluido={() => navigate('/assinar-documentos')}
        onCancelar={() => navigate('/assinar-documentos')}
      />
    </div>
  )
}
