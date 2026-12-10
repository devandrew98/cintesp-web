import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MolduraAssinatura, PdfPaginaViewer } from '@/components/assinaturas/PdfPaginaViewer'
import { MinhaAssinaturaModal } from '@/components/assinaturas/MinhaAssinaturaModal'
import { useMinhaAssinatura } from '@/components/assinaturas/useMinhaAssinatura'
import { pdfDoEnvioComPosicoes } from './baixar'
import { baixarPdfAssinadoRelatorio, enviarPdfAssinadoRelatorio, type EnvioRelatorio } from '@/data/relatorios'
import { carimbarAssinatura, codigoDoDocumento, gerarImagemAssinatura, PROPORCAO_ASSINATURA } from '@/lib/assinaturaPdf'
import type { ModeloRelatorio } from '@/lib/relatorios'
import { mensagemErro } from '@/lib/utils'
import type { Usuario } from '@/types'

/**
 * "Revisar e Assinar": mostra o relatório final (papel timbrado), marca onde a
 * assinatura do CINTESP vai entrar, pede a concordância com os termos e carimba.
 * `quem` = 'pesquisador' assina na linha da esquerda; 'final' (coordenação) na da direita,
 * por cima do PDF já assinado pelo pesquisador, se houver.
 */
export function RevisarAssinarRelatorio({
  modelo,
  envio,
  quem,
  usuario,
  onConcluido,
  onCancelar,
}: {
  modelo: ModeloRelatorio
  envio: EnvioRelatorio
  quem: 'pesquisador' | 'final'
  usuario: Pick<Usuario, 'id' | 'nome' | 'email'>
  onConcluido: () => void
  onCancelar: () => void
}) {
  const qc = useQueryClient()
  const { data: minhaAssinatura = null, isLoading: carregandoAss } = useMinhaAssinatura(usuario.id)
  const [editando, setEditando] = useState(false)
  const [pagina, setPagina] = useState<number | null>(null)
  const [concordo, setConcordo] = useState(false)

  // PDF a ser assinado + posição da linha de assinatura.
  const { data, isLoading, error } = useQuery({
    queryKey: ['relatorio-assinar', envio.id, quem, envio.enviadoEm, envio.assinadoPesquisador],
    queryFn: async () => {
      const gerado = await pdfDoEnvioComPosicoes(modelo, envio)
      const pos = quem === 'pesquisador' ? gerado.posicoes.esquerda : gerado.posicoes.direita
      // A coordenação assina por cima do PDF que o pesquisador já assinou (se ele assinou).
      const bytes = quem === 'final' && envio.assinadoPesquisador ? await baixarPdfAssinadoRelatorio(envio.id, 'pesquisador') : gerado.bytes
      return { bytes, pos }
    },
    staleTime: Infinity,
    gcTime: 0,
  })

  const assinar = useMutation({
    mutationFn: async () => {
      if (!data || !minhaAssinatura) throw new Error('Faltam dados.')
      const imagem = await gerarImagemAssinatura(
        minhaAssinatura,
        quem === 'pesquisador' ? 'Pesquisador' : 'Coordenação',
        new Date(),
        codigoDoDocumento(envio.id),
      )
      const final = await carimbarAssinatura(data.bytes, imagem, data.pos)
      await enviarPdfAssinadoRelatorio(envio.id, quem, final)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['relatorio-envios'] })
      onConcluido()
    },
  })

  const pos = data?.pos
  const paginaAtual = pagina ?? pos?.pagina ?? 1

  return (
    <div className="space-y-4">
      {!carregandoAss && !minhaAssinatura && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <span>Crie a sua assinatura antes de assinar o relatório.</span>
          <Button variant="secondary" onClick={() => setEditando(true)}>
            Criar minha assinatura
          </Button>
        </div>
      )}

      {isLoading && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
        </div>
      )}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{mensagemErro(error)}</p>}

      {data && pos && (
        <>
          <p className="text-center text-xs text-slate-500">
            Confira o relatório. Sua assinatura vai entrar na moldura âmbar (página {pos.pagina}).
          </p>
          <PdfPaginaViewer bytes={data.bytes} pagina={paginaAtual} onPagina={(p) => setPagina(Math.max(1, p))}>
            {(razao) =>
              pos.pagina === paginaAtual && <MolduraAssinatura {...pos} proporcao={PROPORCAO_ASSINATURA} razao={razao} rotulo="Sua assinatura" cor="ambar" />
            }
          </PdfPaginaViewer>

          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <p className="mb-2 font-semibold">Termos</p>
            <ul className="mb-3 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
              {quem === 'pesquisador' ? (
                <>
                  <li>As informações e fotos deste relatório são verdadeiras e foram preenchidas por mim.</li>
                  <li>A assinatura do CINTESP será aplicada neste documento com o meu nome, a data e a hora.</li>
                  <li>Se eu editar as respostas depois, esta assinatura deixa de valer e será preciso assinar de novo.</li>
                </>
              ) : (
                <>
                  <li>Conferi o conteúdo deste relatório e estou de acordo com ele.</li>
                  <li>A assinatura do CINTESP será aplicada neste documento com o meu nome, a data e a hora.</li>
                </>
              )}
            </ul>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={concordo} onChange={(e) => setConcordo(e.target.checked)} />
              Li o relatório e concordo com os termos acima.
            </label>
          </div>
        </>
      )}

      {assinar.isError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{mensagemErro(assinar.error)}</p>}

      <div className="sticky bottom-3 flex justify-end gap-2 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
        <Button variant="secondary" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button icon={PenLine} onClick={() => assinar.mutate()} disabled={!concordo || !minhaAssinatura || !data || assinar.isPending}>
          {assinar.isPending ? 'Assinando…' : 'Assinar relatório'}
        </Button>
      </div>

      <MinhaAssinaturaModal
        usuarioId={usuario.id}
        inicial={minhaAssinatura}
        nomePadrao={usuario.nome}
        emailPadrao={usuario.email}
        open={editando}
        onClose={() => setEditando(false)}
      />
    </div>
  )
}
