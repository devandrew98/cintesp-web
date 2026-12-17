import { useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Loader2, MapPin, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { atualizarLocalizacao } from '@/data/inventario'
import { lerPlanilhaDeLocais, sugerirLocais, type LinhaLocal, type SituacaoLocal } from '@/lib/inventarioLocais'
import type { ItemInventario } from '@/lib/inventario'
import { cn, mensagemErro } from '@/lib/utils'

const SITUACOES: Record<SituacaoLocal, { rotulo: string; cor: string }> = {
  certo: { rotulo: 'Encontrados', cor: 'text-emerald-600' },
  escolher: { rotulo: 'Em mais de um lugar', cor: 'text-amber-600' },
  parecido: { rotulo: 'Nome parecido', cor: 'text-sky-600' },
  nao_encontrado: { rotulo: 'Não encontrados', cor: 'text-slate-500' },
}

/**
 * Preenche a localização dos itens já cadastrados a partir da planilha de salas
 * e armários. Nada é gravado antes de a pessoa conferir e confirmar.
 */
export function PreencherLocalizacoes({
  itens,
  onVoltar,
  onConcluido,
}: {
  itens: ItemInventario[]
  onVoltar: () => void
  onConcluido: (texto: string, ok: boolean) => void
}) {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [arquivo, setArquivo] = useState('')
  const [linhas, setLinhas] = useState<LinhaLocal[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<SituacaoLocal | 'todos'>('todos')
  const [substituir, setSubstituir] = useState(false)
  /** Escolhas feitas na tela, por item (sobrepõem a sugestão). */
  const [escolhas, setEscolhas] = useState<Record<string, string>>({})
  const [marcas, setMarcas] = useState<Record<string, boolean>>({})

  const sugestoes = useMemo(() => (linhas ? sugerirLocais(itens, linhas) : []), [itens, linhas])
  const todosLocais = useMemo(
    () => [...new Set((linhas ?? []).map((l) => l.local))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })),
    [linhas],
  )

  const estado = sugestoes.map((s) => {
    const local = escolhas[s.item.id] ?? s.local
    const atual = s.item.localizacao?.trim() ?? ''
    const muda = Boolean(local) && local !== atual
    // Marcado por padrão: achado com certeza (ou escolhido à mão) e sem passar por cima do que já existe.
    const padrao = (s.situacao === 'certo' || escolhas[s.item.id] !== undefined) && (!atual || substituir)
    return { ...s, local, atual, muda, marcado: muda && (marcas[s.item.id] ?? padrao) }
  })
  const selecionados = estado.filter((e) => e.marcado)
  const visiveis = estado.filter((e) => filtro === 'todos' || e.situacao === filtro)
  const comLocal = estado.filter((e) => e.atual).length

  async function carregar(file: File) {
    setErro(null)
    try {
      const lidas = await lerPlanilhaDeLocais(file)
      setArquivo(file.name)
      setLinhas(lidas)
      setEscolhas({})
      setMarcas({})
    } catch (e) {
      setErro(mensagemErro(e))
      setLinhas(null)
    }
  }

  const aplicar = useMutation({
    mutationFn: async () => {
      let ok = 0
      let falha = ''
      for (const s of selecionados) {
        try {
          await atualizarLocalizacao(s.item.id, s.local)
          ok++
        } catch (e) {
          falha = mensagemErro(e)
          break
        }
      }
      return { ok, total: selecionados.length, falha }
    },
    onSuccess: ({ ok, total, falha }) => {
      qc.invalidateQueries({ queryKey: ['inventario'] })
      onConcluido(
        falha
          ? `${ok} de ${total} localizações gravadas. Parou por um erro: ${falha}`
          : `Localização preenchida em ${ok} ite${ok === 1 ? 'm' : 'ns'}.`,
        !falha,
      )
    },
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" icon={ArrowLeft} onClick={onVoltar} disabled={aplicar.isPending}>
          Voltar
        </Button>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-800 dark:text-slate-100">
          <MapPin className="h-5 w-5 text-brand-600" /> Preencher localizações
        </h2>
      </div>

      <div className="card space-y-3 px-4 py-4">
        <p className="text-sm text-slate-500">
          Envie a planilha de salas e armários. Os itens já cadastrados são localizados <strong>pelo nome</strong> e somente o
          campo <strong>Localização</strong> é alterado. Confira a lista antes de confirmar.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void carregar(f)
            e.target.value = ''
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" icon={Upload} onClick={() => inputRef.current?.click()} disabled={aplicar.isPending}>
            {linhas ? 'Trocar planilha' : 'Escolher planilha'}
          </Button>
          {linhas && (
            <span className="text-sm text-slate-500">
              {arquivo} · {linhas.length} itens em {todosLocais.length} locais
            </span>
          )}
        </div>
        {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10">{erro}</p>}
      </div>

      {linhas && (
        <>
          <div className="flex flex-wrap gap-2">
            {(['todos', ...Object.keys(SITUACOES)] as (SituacaoLocal | 'todos')[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFiltro(f)}
                className={cn(
                  'rounded-full border px-3 py-1 text-sm font-medium',
                  filtro === f
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300',
                )}
              >
                {f === 'todos' ? 'Todos' : SITUACOES[f].rotulo} (
                {f === 'todos' ? estado.length : estado.filter((e) => e.situacao === f).length})
              </button>
            ))}
          </div>

          {comLocal > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={substituir} onChange={(e) => setSubstituir(e.target.checked)} />
              Substituir também a localização dos {comLocal} itens que já têm uma
            </label>
          )}

          <ul className="space-y-2">
            {visiveis.map((e) => (
              <li key={e.item.id} className="card flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap">
                <input
                  type="checkbox"
                  aria-label={`Atualizar ${e.item.nome}`}
                  checked={e.marcado}
                  disabled={!e.muda}
                  onChange={(ev) => setMarcas({ ...marcas, [e.item.id]: ev.target.checked })}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800 dark:text-slate-100">{e.item.nome}</p>
                  <p className="truncate text-xs text-slate-400">
                    <span className={SITUACOES[e.situacao].cor}>{SITUACOES[e.situacao].rotulo}</span>
                    {e.nomePlanilha && ` · na planilha: ${e.nomePlanilha}`}
                    {e.atual && ` · hoje: ${e.atual}`}
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <Select
                    aria-label={`Localização de ${e.item.nome}`}
                    value={e.local}
                    onChange={(ev) => {
                      setEscolhas({ ...escolhas, [e.item.id]: ev.target.value })
                      setMarcas({ ...marcas, [e.item.id]: Boolean(ev.target.value) })
                    }}
                  >
                    <option value="">— não alterar —</option>
                    {e.candidatos.length > 0 && (
                      <optgroup label="Pelo nome">
                        {e.candidatos.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        {e.candidatos.length > 1 && <option value={e.candidatos.join('; ')}>Todos esses locais</option>}
                      </optgroup>
                    )}
                    <optgroup label="Todos os locais">
                      {todosLocais
                        .filter((l) => !e.candidatos.includes(l))
                        .map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                    </optgroup>
                  </Select>
                </div>
              </li>
            ))}
          </ul>

          <div className="sticky bottom-3 flex justify-end">
            <Button
              icon={aplicar.isPending ? Loader2 : MapPin}
              onClick={() => aplicar.mutate()}
              disabled={aplicar.isPending || selecionados.length === 0}
              className="shadow-lg"
            >
              {aplicar.isPending
                ? 'Gravando…'
                : `Preencher ${selecionados.length} localiza${selecionados.length === 1 ? 'ção' : 'ções'}`}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
