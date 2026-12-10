import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { CamposFormulario } from '@/components/relatorios/CamposFormulario'
import { listarUsuarios } from '@/data/api'
import { enviarRespostasRelatorio, listarEnviosRelatorio, listarModelosRelatorio } from '@/data/relatorios'
import { usePermissoes } from '@/hooks/usePermissoes'
import { limparRespostas, respostasIniciais, validarRespostas, type Respostas } from '@/lib/relatorios'
import { mensagemErro } from '@/lib/utils'

/** O pesquisador preenche o relatório numa página inteira (campos do cadastro já vêm preenchidos). */
export function PreencherRelatorioPage() {
  const { envioId } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { perfil } = usePermissoes()
  const { data: modelos = [], isLoading: l1 } = useQuery({ queryKey: ['relatorio-modelos'], queryFn: listarModelosRelatorio })
  const { data: envios = [], isLoading: l2 } = useQuery({ queryKey: ['relatorio-envios'], queryFn: listarEnviosRelatorio })
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios'], queryFn: listarUsuarios })
  const [respostas, setRespostas] = useState<Respostas>({})
  const [erros, setErros] = useState<string[]>([])

  const envio = envios.find((e) => e.id === envioId && e.pesquisadorId === perfil?.id)
  const modelo = modelos.find((m) => m.id === envio?.modeloId)
  const usuario = usuarios.find((u) => u.id === perfil?.id)

  useEffect(() => {
    if (modelo && envio) setRespostas(respostasIniciais(modelo.campos, usuario, envio.respostas))
    // Só reinicia ao trocar de envio / quando o cadastro chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envio?.id, modelo?.id, usuario?.id])

  const enviar = useMutation({
    mutationFn: (r: Respostas) => enviarRespostasRelatorio(envio!.id, r),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['relatorio-envios'] })
      navigate('/assinar-documentos')
    },
    onError: (e) => setErros([mensagemErro(e)]),
  })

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

  function submeter() {
    const limpas = limparRespostas(modelo!.campos, respostas)
    const e = validarRespostas(modelo!.campos, limpas)
    setErros(e)
    if (e.length === 0) enviar.mutate(limpas)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/assinar-documentos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Assinaturas e Relatórios
      </Link>
      <PageHeader title={modelo.titulo} subtitle={modelo.subtitulo || undefined} />

      <div className="card p-5 sm:p-6">
        <CamposFormulario envioId={envio.id} campos={modelo.campos} respostas={respostas} onChange={(id, v) => setRespostas((r) => ({ ...r, [id]: v }))} />
        {envio.assinadoPesquisador && (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            Atenção: ao reenviar, o PDF que você já assinou deixa de valer e será preciso assinar de novo.
          </p>
        )}
        {erros.length > 0 && (
          <ul className="mt-4 list-disc space-y-0.5 rounded-lg bg-red-50 py-2 pl-7 pr-3 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="sticky bottom-3 mt-4 flex justify-end gap-2 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
        <Button variant="secondary" onClick={() => navigate('/assinar-documentos')}>
          Cancelar
        </Button>
        <Button onClick={submeter} disabled={enviar.isPending || modelo.encerrado}>
          {enviar.isPending ? 'Enviando…' : envio.status === 'enviado' ? 'Reenviar respostas' : 'Enviar respostas'}
        </Button>
      </div>
    </div>
  )
}
