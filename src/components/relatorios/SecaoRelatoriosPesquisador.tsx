import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ClipboardList, Download, Eye, Loader2, Pencil, PenLine } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { baixarRelatorio } from './baixar'
import { listarUsuarios } from '@/data/api'
import {
  baixarPdfAssinadoRelatorio,
  listarEnviosRelatorio,
  listarModelosRelatorio,
  type EnvioRelatorio,
} from '@/data/relatorios'
import { baixarArquivo } from '@/lib/assinaturaPdf'
import { nomeArquivoRelatorio } from '@/lib/relatorios'
import { mensagemErro } from '@/lib/utils'

/** "Assinaturas e Relatórios": relatórios que o pesquisador precisa preencher e os já enviados. */
export function SecaoRelatoriosPesquisador({ pesquisadorId }: { pesquisadorId?: string }) {
  const { data: modelos = [], isLoading: l1 } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [], isLoading: l2 } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })
  const [erro, setErro] = useState<string | null>(null)

  const meus = envios.filter((e) => e.pesquisadorId === pesquisadorId)
  const pendentes = meus.filter((e) => e.status === 'pendente')
  const enviados = meus.filter((e) => e.status === 'enviado')
  const modeloDe = (e: EnvioRelatorio) => modelos.find((m) => m.id === e.modeloId)
  /** O administrador acrescentou campos depois do envio (ids que ainda não estão nas respostas). */
  const temCamposNovos = (e: EnvioRelatorio) => {
    const m = modeloDe(e)
    return Boolean(m && m.campos.some((c) => c.tipo !== 'secao' && !(c.id in e.respostas)))
  }

  async function baixar(e: EnvioRelatorio) {
    setErro(null)
    const m = modeloDe(e)
    if (!m) return
    try {
      await baixarRelatorio(m, { ...e, pesquisadorNome: e.pesquisadorNome ?? usuarios.find((u) => u.id === e.pesquisadorId)?.nome })
    } catch (x) {
      setErro(mensagemErro(x))
    }
  }

  async function baixarAssinado(e: EnvioRelatorio, versao: 'pesquisador' | 'final') {
    setErro(null)
    try {
      const bytes = await baixarPdfAssinadoRelatorio(e.id, versao)
      baixarArquivo(bytes, nomeArquivoRelatorio(`${modeloDe(e)?.titulo ?? 'Relatório'} (assinado)`, e.pesquisadorNome ?? 'pesquisador'))
    } catch (x) {
      setErro(mensagemErro(x))
    }
  }

  if (l1 || l2) return <Loader2 className="mb-6 h-5 w-5 animate-spin text-brand-600" />
  if (meus.length === 0) return null

  return (
    <>
      {erro && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}

      <div className="card mb-6 p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <ClipboardList className="h-4 w-4 text-amber-500" /> Relatórios para preencher
          {pendentes.length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">{pendentes.length}</span>}
        </h2>
        {pendentes.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum relatório pendente.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {pendentes.map((e) => {
              const m = modeloDe(e)
              if (!m) return null
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-100">{m.titulo}</p>
                    <p className="text-xs text-slate-400">Recebido em {new Date(e.criadoEm).toLocaleDateString('pt-BR')}</p>
                  </div>
                  {m.encerrado ? (
                    <Badge tone="slate">Encerrado</Badge>
                  ) : (
                    <Link to={`/assinar-documentos/relatorio/${e.id}`}>
                      <Button icon={Pencil}>Preencher</Button>
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {enviados.length > 0 && (
        <div className="card mb-6 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Relatórios enviados
          </h2>
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {enviados.map((e) => {
              const m = modeloDe(e)
              if (!m) return null
              return (
                <li key={e.id} className="space-y-3 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-100">{m.titulo}</p>
                      <p className="text-xs text-slate-400">Enviado em {e.enviadoEm ? new Date(e.enviadoEm).toLocaleString('pt-BR') : '—'}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {e.assinadoPesquisador ? <Badge tone="green">Assinado por você</Badge> : <Badge tone="amber">Falta assinar</Badge>}
                        {e.assinadoFinal && <Badge tone="blue">Assinado pela coordenação</Badge>}
                        {!e.assinadoFinal && !m.encerrado && temCamposNovos(e) && <Badge tone="amber">Há campos novos para preencher</Badge>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!e.assinadoFinal && (
                        <Link to={`/assinar-documentos/relatorio/${e.id}/assinar`}>
                          <Button icon={PenLine}>{e.assinadoPesquisador ? 'Assinar de novo' : 'Revisar e Assinar'}</Button>
                        </Link>
                      )}
                      <Link to={`/assinar-documentos/relatorio/${e.id}/visualizar`}>
                        <Button variant="secondary" icon={Eye}>
                          Visualizar
                        </Button>
                      </Link>
                      {!e.assinadoFinal && !m.encerrado && (
                        <Link to={`/assinar-documentos/relatorio/${e.id}`}>
                          <Button variant="secondary" icon={Pencil}>
                            Editar respostas
                          </Button>
                        </Link>
                      )}
                      <Button variant="secondary" icon={Download} onClick={() => baixar(e)}>
                        Baixar PDF
                      </Button>
                      {e.assinadoPesquisador && (
                        <Button variant="secondary" icon={Download} onClick={() => baixarAssinado(e, 'pesquisador')}>
                          Baixar assinado
                        </Button>
                      )}
                    </div>
                  </div>
                  {e.assinadoFinal && (
                    <Button variant="secondary" icon={Download} onClick={() => baixarAssinado(e, 'final')}>
                      Baixar versão final assinada
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

    </>
  )
}
