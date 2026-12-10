import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, PenLine, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { RespostasLeitura } from './CamposFormulario'
import { baixarRelatorio } from './baixar'
import { baixarPdfAssinadoRelatorio, type EnvioRelatorio } from '@/data/relatorios'
import { baixarArquivo } from '@/lib/assinaturaPdf'
import { nomeArquivoRelatorio, type ModeloRelatorio } from '@/lib/relatorios'
import { mensagemErro } from '@/lib/utils'

/** Administração: respostas de uma pessoa (painel inline), PDF e assinatura da coordenação. */
export function EnvioRelatorioPainel({ modelo, envio, onCancelar }: { modelo: ModeloRelatorio; envio: EnvioRelatorio; onCancelar?: () => void }) {
  const [erro, setErro] = useState<string | null>(null)
  const nome = envio.pesquisadorNome ?? 'pesquisador'

  async function acao(fn: () => Promise<void>) {
    setErro(null)
    try {
      await fn()
    } catch (e) {
      setErro(mensagemErro(e))
    }
  }
  const baixarAssinado = (versao: 'pesquisador' | 'final') =>
    acao(async () => baixarArquivo(await baixarPdfAssinadoRelatorio(envio.id, versao), nomeArquivoRelatorio(`${modelo.titulo} (assinado)`, nome)))

  if (envio.status !== 'enviado') {
    return (
      <div className="card px-6 py-16 text-center text-slate-400">
        <p className="font-medium text-slate-600 dark:text-slate-300">{nome}</p>
        <p className="mt-1 text-sm">Ainda não preencheu este relatório.</p>
        {onCancelar && (
          <Button variant="secondary" icon={XCircle} className="mt-4" onClick={onCancelar}>
            Cancelar envio para {nome}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{nome}</h2>
          <p className="text-xs text-slate-400">Enviado em {envio.enviadoEm ? new Date(envio.enviadoEm).toLocaleString('pt-BR') : '—'}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {envio.assinadoPesquisador ? <Badge tone="green">Assinado pelo pesquisador</Badge> : <Badge tone="slate">Pesquisador ainda não assinou</Badge>}
            {envio.assinadoFinal ? <Badge tone="blue">Assinado pela coordenação</Badge> : <Badge tone="amber">Falta assinatura da coordenação</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {onCancelar && (
            <Button variant="secondary" icon={XCircle} onClick={onCancelar}>
              Cancelar envio
            </Button>
          )}
          <Button icon={Download} onClick={() => acao(() => baixarRelatorio(modelo, envio))}>
            Baixar PDF
          </Button>
        </div>
      </div>

      <RespostasLeitura campos={modelo.campos} respostas={envio.respostas} />

      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Link to={`/admin/relatorios/${modelo.id}/assinar/${envio.id}`}>
          <Button icon={PenLine}>{envio.assinadoFinal ? 'Assinar de novo' : 'Revisar e assinar'}</Button>
        </Link>
        {envio.assinadoPesquisador && (
          <Button variant="secondary" icon={Download} onClick={() => baixarAssinado('pesquisador')}>
            PDF assinado pelo pesquisador
          </Button>
        )}
        {envio.assinadoFinal && (
          <Button variant="secondary" icon={Download} onClick={() => baixarAssinado('final')}>
            Baixar versão final assinada
          </Button>
        )}
      </div>
      {erro && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}
    </div>
  )
}
