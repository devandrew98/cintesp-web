import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Loader2, Pencil } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { PdfPaginaViewer } from '@/components/assinaturas/PdfPaginaViewer'
import { baixarRelatorio, pdfDoEnvio } from '@/components/relatorios/baixar'
import { baixarPdfAssinadoRelatorio, listarEnviosRelatorio, listarModelosRelatorio } from '@/data/relatorios'
import { usePermissoes } from '@/hooks/usePermissoes'
import { mensagemErro } from '@/lib/utils'

/** O pesquisador confere o documento final, igual ao que será baixado (papel timbrado, assinaturas etc.). */
export function VisualizarRelatorioPage() {
  const { envioId } = useParams()
  const { perfil } = usePermissoes()
  const { data: modelos = [], isLoading: l1 } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [], isLoading: l2 } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [pagina, setPagina] = useState(1)
  const [erro, setErro] = useState<string | null>(null)

  const envio = envios.find((e) => e.id === envioId && e.pesquisadorId === perfil?.id)
  const modelo = modelos.find((m) => m.id === envio?.modeloId)

  useEffect(() => {
    if (!modelo || !envio) return
    let cancelado = false
    // Já assinado? Mostra o arquivo assinado (o mesmo que será baixado); senão, o documento gerado agora.
    const versao = envio.assinadoFinal ? 'final' : envio.assinadoPesquisador ? 'pesquisador' : null
    const gerar = () => pdfDoEnvio(modelo, { ...envio, pesquisadorNome: perfil?.nome ?? envio.pesquisadorNome })
    ;(versao ? baixarPdfAssinadoRelatorio(envio.id, versao).catch(gerar) : gerar())
      .then((b) => !cancelado && setBytes(b))
      .catch((e) => setErro(mensagemErro(e)))
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelo?.id, envio?.id, envio?.enviadoEm, envio?.assinadoPesquisador, envio?.assinadoFinal])

  if (l1 || l2) return <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-brand-600" />
  if (!modelo || !envio) {
    return (
      <div>
        <PageHeader title="Relatório" subtitle="Relatório não encontrado." />
        <Link to="/assinar-documentos" className="text-brand-600 underline">
          Voltar
        </Link>
      </div>
    )
  }

  const podeEditar = !envio.assinadoFinal && !modelo.encerrado

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/assinar-documentos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Assinaturas e Relatórios
      </Link>
      <PageHeader
        title={modelo.titulo}
        subtitle={envio.enviadoEm ? `Enviado em ${new Date(envio.enviadoEm).toLocaleString('pt-BR')}` : undefined}
        actions={
          <div className="flex flex-wrap gap-2">
            {podeEditar && (
              <Link to={`/assinar-documentos/relatorio/${envio.id}`}>
                <Button variant="secondary" icon={Pencil}>
                  Editar respostas
                </Button>
              </Link>
            )}
            <Button
              icon={Download}
              onClick={() =>
                baixarRelatorio(modelo, { ...envio, pesquisadorNome: perfil?.nome ?? envio.pesquisadorNome }).catch((e) => setErro(mensagemErro(e)))
              }
            >
              Baixar PDF
            </Button>
          </div>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {envio.assinadoPesquisador && <Badge tone="green">Assinado por você</Badge>}
        {envio.assinadoFinal && <Badge tone="blue">Assinado pela coordenação</Badge>}
      </div>

      {erro && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}

      {bytes ? (
        <PdfPaginaViewer bytes={bytes} pagina={pagina} onPagina={setPagina} />
      ) : (
        !erro && (
          <div className="card flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        )
      )}
    </div>
  )
}
