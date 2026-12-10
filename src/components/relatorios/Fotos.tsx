import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { enviarFotoRelatorio, urlsFotosRelatorio } from '@/data/relatorios'
import { reduzirImagem } from '@/lib/imagem'
import { juntarFotos, listarFotos } from '@/lib/relatorios'
import { cn, mensagemErro } from '@/lib/utils'

/** Miniaturas (links temporários buscados de uma vez para o conjunto de fotos). */
function useUrls(caminhos: string[]) {
  return useQuery({
    queryKey: ['relatorio-fotos', [...caminhos].sort().join('|')],
    queryFn: () => urlsFotosRelatorio(caminhos),
    enabled: caminhos.length > 0,
    staleTime: 30 * 60 * 1000,
  }).data
}

function Miniatura({ url, pequena, onRemover }: { url?: string; pequena?: boolean; onRemover?: () => void }) {
  return (
    <div className={cn('group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800', pequena ? 'h-16 w-16' : 'h-24 w-24')}>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </a>
      ) : (
        <Loader2 className="absolute inset-0 m-auto h-4 w-4 animate-spin text-slate-400" />
      )}
      {onRemover && (
        <button
          type="button"
          onClick={onRemover}
          className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-red-600"
          title="Remover foto"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

/** Escolher/tirar fotos e enviá-las; o valor guardado é a lista de caminhos ("a|b|c"). */
export function FotosInput({
  envioId,
  value,
  onChange,
  max,
  pequeno,
}: {
  envioId?: string
  value: string
  onChange: (v: string) => void
  max: number
  pequeno?: boolean
}) {
  const fotos = listarFotos(value)
  const urls = useUrls(fotos)
  const inputRef = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [remover, setRemover] = useState<string | null>(null)

  async function escolher(arquivos: FileList | null) {
    if (!arquivos || arquivos.length === 0 || !envioId) return
    setErro(null)
    setEnviando(true)
    try {
      const novos: string[] = []
      for (const arq of Array.from(arquivos).slice(0, max - fotos.length)) {
        if (!arq.type.startsWith('image/')) continue
        novos.push(await enviarFotoRelatorio(envioId, await reduzirImagem(arq, 1280, 0.75)))
      }
      if (novos.length) onChange(juntarFotos([...fotos, ...novos]))
      if (arquivos.length > max - fotos.length) setErro(`Máximo de ${max} fotos aqui.`)
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setEnviando(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-2">
        {fotos.map((c) => (
          <Miniatura key={c} url={urls?.get(c)} pequena={pequeno} onRemover={() => setRemover(c)} />
        ))}
        {fotos.length < max && (
          <button
            type="button"
            disabled={enviando || !envioId}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand-500 hover:text-brand-600 disabled:opacity-60 dark:border-slate-600',
              pequeno ? 'h-16 w-16' : 'h-24 w-24',
            )}
          >
            {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            {!pequeno && (enviando ? 'Enviando…' : 'Adicionar')}
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => escolher(e.target.files)} />
      {erro && <p className="text-xs text-red-600 dark:text-red-300">{erro}</p>}
      <ConfirmDialog
        open={remover !== null}
        onClose={() => setRemover(null)}
        onConfirm={() => remover && onChange(juntarFotos(fotos.filter((x) => x !== remover)))}
        title="Excluir imagem"
        message="Tem certeza que deseja excluir essa imagem do seu formulário?"
      />
    </div>
  )
}

/** Só leitura: miniaturas que abrem a foto em tamanho grande. */
export function FotosLeitura({ value }: { value: string }) {
  const fotos = listarFotos(value)
  const urls = useUrls(fotos)
  if (fotos.length === 0) return <span>—</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {fotos.map((c) => (
        <Miniatura key={c} url={urls?.get(c)} pequena />
      ))}
    </div>
  )
}
