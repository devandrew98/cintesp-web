import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { FotosInput, FotosLeitura } from './Fotos'
import { contarLinhas } from '@/lib/linhasTexto'
import {
  formatarValor,
  juntarPeriodo,
  MAX_FOTOS_CAMPO,
  MAX_FOTOS_CELULA,
  separarPeriodo,
  type CampoRelatorio,
  type ColunaTabela,
  type LinhaTabela,
  type Respostas,
} from '@/lib/relatorios'

/** Dois campos de data ("de" e "até") guardados como "de|até". */
function PeriodoInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { de, ate } = separarPeriodo(value)
  return (
    <div className="flex items-center gap-2">
      <Input type="date" value={de} max={ate || undefined} onChange={(e) => onChange(juntarPeriodo(e.target.value, ate))} aria-label="De" />
      <span className="text-xs text-slate-400">a</span>
      <Input type="date" value={ate} min={de || undefined} onChange={(e) => onChange(juntarPeriodo(de, e.target.value))} aria-label="Até" />
    </div>
  )
}

function CelulaInput({ coluna, value, onChange, envioId }: { coluna: ColunaTabela; value: string; onChange: (v: string) => void; envioId?: string }) {
  if (coluna.tipo === 'fotos') return <FotosInput envioId={envioId} value={value} onChange={onChange} max={MAX_FOTOS_CELULA} pequeno />
  if (coluna.tipo === 'periodo') return <PeriodoInput value={value} onChange={onChange} />
  const type = coluna.tipo === 'data' ? 'date' : coluna.tipo === 'numero' ? 'number' : 'text'
  return <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} />
}

function TabelaInput({ campo, linhas, onChange, envioId }: { campo: CampoRelatorio; linhas: LinhaTabela[]; onChange: (l: LinhaTabela[]) => void; envioId?: string }) {
  const colunas = campo.colunas ?? []
  const atualizar = (i: number, colId: string, v: string) =>
    onChange(linhas.map((l, j) => (j === i ? { ...l, [colId]: v } : l)))
  return (
    <div className="space-y-3">
      {linhas.map((linha, i) => (
        <div key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Linha {i + 1}</span>
            {linhas.length > 1 && (
              <button
                type="button"
                onClick={() => onChange(linhas.filter((_, j) => j !== i))}
                className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                title="Remover linha"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {colunas.map((col) => (
              <Field key={col.id} label={col.rotulo}>
                <CelulaInput coluna={col} value={linha[col.id] ?? ''} onChange={(v) => atualizar(i, col.id, v)} envioId={envioId} />
              </Field>
            ))}
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" icon={Plus} onClick={() => onChange([...linhas, {}])}>
        Adicionar linha
      </Button>
    </div>
  )
}

/** O formulário que o pesquisador preenche, montado a partir dos campos do modelo. */
export function CamposFormulario({
  campos,
  respostas,
  onChange,
  envioId,
}: {
  campos: CampoRelatorio[]
  respostas: Respostas
  onChange: (id: string, valor: Respostas[string]) => void
  /** Envio em que as fotos serão guardadas. */
  envioId?: string
}) {
  return (
    <div className="space-y-4">
      {campos.map((c) => {
        if (c.tipo === 'secao') {
          return (
            <h3 key={c.id} className="border-b-2 border-brand-700 pb-1 pt-3 text-base font-semibold text-brand-800 dark:text-brand-300">
              {c.rotulo}
            </h3>
          )
        }
        const v = respostas[c.id]
        const texto = typeof v === 'string' ? v : ''
        const rotulo = c.obrigatorio ? `${c.rotulo} *` : c.rotulo
        const usadas = c.tipo === 'textoLongo' && c.maxLinhas ? contarLinhas(texto) : 0
        const contador = c.tipo === 'textoLongo' && c.maxLinhas ? `${usadas}/${c.maxLinhas} linhas` : ''
        const dica = [c.ajuda, contador].filter(Boolean).join(' · ') || undefined

        if (c.tipo === 'tabela') {
          return (
            <div key={c.id}>
              <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">{rotulo}</p>
              <TabelaInput campo={c} linhas={Array.isArray(v) ? v : [{}]} onChange={(l) => onChange(c.id, l)} envioId={envioId} />
              {c.ajuda && <p className="mt-1 text-xs text-slate-400">{c.ajuda}</p>}
            </div>
          )
        }
        return (
          <Field key={c.id} label={rotulo} hint={dica}>
            {c.tipo === 'textoLongo' ? (
              <Textarea
                rows={c.maxLinhas ?? 4}
                value={texto}
                onChange={(e) => {
                  const novo = e.target.value
                  // Passou do limite de linhas? Só aceita se estiver apagando.
                  if (c.maxLinhas && contarLinhas(novo) > c.maxLinhas && novo.length >= texto.length) return
                  onChange(c.id, novo)
                }}
              />
            ) : c.tipo === 'selecao' ? (
              <Select value={texto} onChange={(e) => onChange(c.id, e.target.value)}>
                <option value="">Selecione…</option>
                {(c.opcoes ?? []).filter((o) => o.trim()).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            ) : c.tipo === 'fotos' ? (
              <FotosInput envioId={envioId} value={texto} onChange={(x) => onChange(c.id, x)} max={MAX_FOTOS_CAMPO} />
            ) : c.tipo === 'periodo' ? (
              <PeriodoInput value={texto} onChange={(x) => onChange(c.id, x)} />
            ) : (
              <Input
                type={c.tipo === 'data' ? 'date' : c.tipo === 'numero' ? 'number' : 'text'}
                value={texto}
                onChange={(e) => onChange(c.id, e.target.value)}
              />
            )}
          </Field>
        )
      })}
    </div>
  )
}

/** As respostas já enviadas, só para leitura (visualização do administrador). */
export function RespostasLeitura({ campos, respostas }: { campos: CampoRelatorio[]; respostas: Respostas }) {
  return (
    <div className="space-y-3 text-sm">
      {campos.map((c) => {
        if (c.tipo === 'secao') {
          return (
            <h3 key={c.id} className="border-b-2 border-brand-700 pb-1 pt-3 font-semibold text-brand-800 dark:text-brand-300">
              {c.rotulo}
            </h3>
          )
        }
        const v = respostas[c.id]
        if (c.tipo === 'tabela') {
          const linhas = (Array.isArray(v) ? v : []).filter((l) => Object.values(l).some((x) => String(x ?? '').trim()))
          const cols = c.colunas ?? []
          return (
            <div key={c.id}>
              <p className="mb-1 font-medium text-slate-700 dark:text-slate-200">{c.rotulo}</p>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      {cols.map((col) => (
                        <th key={col.id} className="px-3 py-2 font-semibold">
                          {col.rotulo}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {linhas.length === 0 ? (
                      <tr>
                        <td colSpan={cols.length} className="px-3 py-3 text-slate-400">
                          Sem linhas preenchidas.
                        </td>
                      </tr>
                    ) : (
                      linhas.map((l, i) => (
                        <tr key={i}>
                          {cols.map((col) => (
                            <td key={col.id} className="px-3 py-2">
                              {col.tipo === 'fotos' ? <FotosLeitura value={l[col.id] ?? ''} /> : formatarValor(col.tipo, l[col.id]) || '—'}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )
        }
        if (c.tipo === 'fotos') {
          return (
            <div key={c.id}>
              <p className="mb-1 text-xs font-medium text-slate-500">{c.rotulo}</p>
              <FotosLeitura value={typeof v === 'string' ? v : ''} />
            </div>
          )
        }
        const tipo = c.tipo === 'data' || c.tipo === 'periodo' ? c.tipo : 'texto'
        return (
          <div key={c.id}>
            <p className="text-xs font-medium text-slate-500">{c.rotulo}</p>
            <p className="whitespace-pre-wrap break-words text-slate-800 dark:text-slate-100">
              {formatarValor(tipo, typeof v === 'string' ? v : '') || '—'}
            </p>
          </div>
        )
      })}
    </div>
  )
}
