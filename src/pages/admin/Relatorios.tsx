import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ChevronRight, ClipboardList, Loader2, Plus } from 'lucide-react'
import { AdminShell } from '@/components/admin/AdminShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { listarEnviosRelatorio, listarModelosRelatorio } from '@/data/relatorios'

/** Administração > Relatórios: um cartão por relatório, com o andamento das respostas. */
export function AdminRelatoriosPage() {
  const { data: modelos = [], isLoading } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [] } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })

  return (
    <AdminShell
      actions={
        <Link to="/admin/relatorios/novo">
          <Button icon={Plus}>Novo relatório</Button>
        </Link>
      }
    >
      {isLoading ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
      ) : modelos.length === 0 ? (
        <div className="card px-4 py-16 text-center text-slate-400">
          <ClipboardList className="mx-auto mb-2 h-8 w-8" />
          Nenhum relatório criado ainda. Clique em <strong>Novo relatório</strong> para montar o primeiro.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modelos.map((m) => {
            const lista = envios.filter((e) => e.modeloId === m.id)
            const enviados = lista.filter((e) => e.status === 'enviado').length
            const pct = lista.length ? Math.round((enviados / lista.length) * 100) : 0
            return (
              <Link key={m.id} to={`/admin/relatorios/${m.id}`} className="card group flex flex-col gap-3 p-5 transition hover:border-brand-400 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-slate-900 dark:text-white">{m.titulo}</h3>
                    <p className="text-xs text-slate-400">Criado em {new Date(m.criadoEm).toLocaleDateString('pt-BR')}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-300 group-hover:text-brand-600" />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {enviados} de {lista.length} enviados
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                {m.encerrado && <Badge tone="slate">Encerrado</Badge>}
              </Link>
            )
          })}
        </div>
      )}
    </AdminShell>
  )
}
