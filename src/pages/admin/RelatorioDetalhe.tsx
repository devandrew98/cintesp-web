import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Loader2, Lock, LockOpen, Pencil, Trash2, UserPlus } from 'lucide-react'
import { AdminShell } from '@/components/admin/AdminShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/Field'
import { EnvioRelatorioPainel } from '@/components/relatorios/EnvioRelatorioPainel'
import { baixarTodosRelatorios } from '@/components/relatorios/baixar'
import { listarUsuarios } from '@/data/api'
import {
  adicionarDestinatariosRelatorio,
  cancelarEnvioRelatorio,
  definirEncerradoRelatorio,
  excluirModeloRelatorio,
  listarEnviosRelatorio,
  listarModelosRelatorio,
} from '@/data/relatorios'
import { cn, mensagemErro } from '@/lib/utils'

type Filtro = 'todos' | 'enviado' | 'pendente'

/**
 * Administração > Relatórios > um relatório: lista de pesquisadores à esquerda
 * e, ao clicar, as respostas (e a assinatura) ao lado — tudo na mesma tela.
 */
export function AdminRelatorioDetalhePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [selId, setSelId] = useState<string | null>(null)
  const [adicionando, setAdicionando] = useState(false)
  const [sel, setSel] = useState<string[]>([])
  const [busca, setBusca] = useState('')
  const [excluir, setExcluir] = useState(false)
  const [cancelar, setCancelar] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })
  const { data: modelos = [], isLoading } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [] } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })

  const modelo = modelos.find((m) => m.id === id)
  const nomeDe = (pid: string, n?: string) => n ?? usuarios.find((u) => u.id === pid)?.nome ?? '—'
  const lista = useMemo(
    () =>
      envios
        .filter((e) => e.modeloId === id)
        .map((e) => ({ ...e, pesquisadorNome: nomeDe(e.pesquisadorId, e.pesquisadorNome) }))
        .sort((a, b) => a.pesquisadorNome.localeCompare(b.pesquisadorNome)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [envios, id, usuarios],
  )
  const enviados = lista.filter((e) => e.status === 'enviado')
  const filtrada = lista.filter((e) => filtro === 'todos' || e.status === filtro)
  const atual = lista.find((e) => e.id === selId) ?? enviados[0] ?? lista[0]
  const envioCancelar = lista.find((e) => e.id === cancelar)

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['relatorio-modelos'] })
    qc.invalidateQueries({ queryKey: ['relatorio-envios'] })
  }
  const encerrar = useMutation({ mutationFn: (v: boolean) => definirEncerradoRelatorio(id!, v), onSuccess: refresh, onError: (e) => setErro(mensagemErro(e)) })
  const excluirMut = useMutation({
    mutationFn: () => excluirModeloRelatorio(id!),
    onSuccess: () => {
      refresh()
      navigate('/admin/relatorios')
    },
    onError: (e) => setErro(mensagemErro(e)),
  })
  const cancelarMut = useMutation({
    mutationFn: (envioId: string) => cancelarEnvioRelatorio(envioId),
    onSuccess: () => {
      setSelId(null)
      refresh()
    },
    onError: (e) => setErro(mensagemErro(e)),
  })
  const adicionar = useMutation({
    mutationFn: () => adicionarDestinatariosRelatorio(id!, sel),
    onSuccess: () => {
      refresh()
      setSel([])
      setAdicionando(false)
    },
    onError: (e) => setErro(mensagemErro(e)),
  })

  if (isLoading) {
    return (
      <AdminShell>
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
      </AdminShell>
    )
  }
  if (!modelo) {
    return (
      <AdminShell>
        <p className="text-slate-500">Relatório não encontrado.</p>
        <Link to="/admin/relatorios" className="text-brand-600 underline">
          Voltar
        </Link>
      </AdminShell>
    )
  }

  const jaTem = new Set(lista.map((e) => e.pesquisadorId))
  const candidatos = usuarios.filter((u) => u.status === 'ativo' && !jaTem.has(u.id) && u.nome.toLowerCase().includes(busca.toLowerCase()))

  return (
    <AdminShell>
      <Link to="/admin/relatorios" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Relatórios
      </Link>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{modelo.titulo}</h2>
          <p className="text-sm text-slate-500">
            {enviados.length} de {lista.length} enviados {modelo.encerrado && <Badge tone="slate" className="ml-2">Encerrado</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            icon={Download}
            disabled={enviados.length === 0 || gerando}
            onClick={async () => {
              setErro(null)
              setGerando(true)
              try {
                await baixarTodosRelatorios(modelo, lista)
              } catch (e) {
                setErro(mensagemErro(e))
              } finally {
                setGerando(false)
              }
            }}
          >
            {gerando ? 'Gerando…' : 'Baixar todos (ZIP)'}
          </Button>
          <Link to={`/admin/relatorios/${modelo.id}/editar`}>
            <Button variant="secondary" icon={Pencil}>
              Editar relatório
            </Button>
          </Link>
          <Button variant="secondary" icon={UserPlus} onClick={() => setAdicionando(!adicionando)}>
            Enviar a mais pessoas
          </Button>
          <button type="button" onClick={() => encerrar.mutate(!modelo.encerrado)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title={modelo.encerrado ? 'Reabrir para respostas' : 'Encerrar (ninguém mais edita)'}>
            {modelo.encerrado ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => setExcluir(true)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" title="Excluir relatório">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {erro && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}

      {adicionando && (
        <div className="card mb-4 p-4">
          <Input placeholder="Buscar pesquisador…" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-3 max-w-sm" />
          {candidatos.length === 0 ? (
            <p className="text-sm text-slate-400">Todos os pesquisadores ativos já receberam este relatório.</p>
          ) : (
            <ul className="mb-3 grid max-h-52 gap-1 overflow-y-auto text-sm sm:grid-cols-2 lg:grid-cols-3">
              {candidatos.map((u) => (
                <li key={u.id}>
                  <label className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <input type="checkbox" checked={sel.includes(u.id)} onChange={(e) => setSel(e.target.checked ? [...sel, u.id] : sel.filter((x) => x !== u.id))} />
                    {u.nome}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <Button disabled={sel.length === 0 || adicionar.isPending} onClick={() => adicionar.mutate()}>
            Enviar ({sel.length})
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="card overflow-hidden lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
          <div className="flex gap-1 border-b border-slate-100 p-2 text-xs dark:border-slate-800">
            {(['todos', 'enviado', 'pendente'] as Filtro[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFiltro(f)}
                className={cn('flex-1 rounded-lg px-2 py-1.5 font-medium', filtro === f ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800')}
              >
                {f === 'todos' ? `Todos (${lista.length})` : f === 'enviado' ? `Enviados (${enviados.length})` : `Faltam (${lista.length - enviados.length})`}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtrada.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setSelId(e.id)}
                  className={cn('flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60', atual?.id === e.id && 'bg-brand-50/60 dark:bg-brand-500/10')}
                >
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', e.status === 'enviado' ? 'bg-emerald-500' : 'bg-amber-400')} />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">{e.pesquisadorNome}</span>
                  {e.assinadoFinal ? <Badge tone="violet">Assinado</Badge> : e.assinadoPesquisador ? <Badge tone="blue">1 assin.</Badge> : null}
                </button>
              </li>
            ))}
            {filtrada.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">Ninguém nesta lista.</li>}
          </ul>
        </div>

        {atual ? <EnvioRelatorioPainel key={atual.id} modelo={modelo} envio={atual} onCancelar={() => setCancelar(atual.id)} /> : <div className="card px-6 py-16 text-center text-slate-400">Nenhum destinatário.</div>}
      </div>

      <ConfirmDialog
        open={Boolean(envioCancelar)}
        onClose={() => setCancelar(null)}
        onConfirm={() => {
          if (envioCancelar) cancelarMut.mutate(envioCancelar.id)
          setCancelar(null)
        }}
        title="Cancelar envio"
        confirmLabel="Cancelar envio"
        message={
          <>
            Cancelar o envio de <strong>{modelo.titulo}</strong> para <strong>{envioCancelar?.pesquisadorNome}</strong>?
            {envioCancelar?.status === 'enviado' && ' As respostas e os PDFs assinados dessa pessoa serão apagados.'} Ela deixa de ver o relatório. Você pode enviar de novo depois em “Enviar a mais pessoas”.
          </>
        }
      />

      <ConfirmDialog
        open={excluir}
        onClose={() => setExcluir(false)}
        onConfirm={() => excluirMut.mutate()}
        title="Excluir relatório"
        message={
          <>
            Excluir <strong>{modelo.titulo}</strong> e todas as respostas enviadas? Isso não pode ser desfeito. Baixe os PDFs antes se precisar guardá-los.
          </>
        }
      />
    </AdminShell>
  )
}
