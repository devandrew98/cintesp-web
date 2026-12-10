import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Field'
import { atualizarModeloRelatorio, criarModeloRelatorio } from '@/data/relatorios'
import {
  novaColuna,
  novoCampo,
  ORIGENS_PERFIL,
  rotuloTipoCampo,
  TIPOS_CAMPO,
  TIPOS_COLUNA,
  validarModelo,
  type CampoRelatorio,
  type ModeloRelatorio,
  type OrigemPerfil,
  type TipoCampo,
  type TipoColuna,
} from '@/lib/relatorios'
import { mensagemErro } from '@/lib/utils'
import type { Usuario } from '@/types'

function trocar<T>(arr: T[], i: number, j: number): T[] {
  if (j < 0 || j >= arr.length) return arr
  const c = [...arr]
  ;[c[i], c[j]] = [c[j], c[i]]
  return c
}

function EditorCampo({
  campo,
  indice,
  total,
  onChange,
  onMover,
  onRemover,
  fixo,
  colunasFixas,
}: {
  campo: CampoRelatorio
  /** Campo que já existia num relatório com respostas: não pode ser removido. */
  fixo?: boolean
  /** Colunas (de tabelas) que já existiam: não podem ser removidas nem mudar de tipo. */
  colunasFixas?: Set<string>
  indice: number
  total: number
  onChange: (c: CampoRelatorio) => void
  onMover: (passo: -1 | 1) => void
  onRemover: () => void
}) {
  const set = (p: Partial<CampoRelatorio>) => onChange({ ...campo, ...p })
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {indice + 1}. {rotuloTipoCampo(campo.tipo)}
        </span>
        <div className="flex items-center gap-0.5">
          <button type="button" disabled={indice === 0} onClick={() => onMover(-1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" title="Subir">
            <ArrowUp className="h-4 w-4" />
          </button>
          <button type="button" disabled={indice === total - 1} onClick={() => onMover(1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" title="Descer">
            <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" disabled={fixo} onClick={onRemover} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-500/10" title={fixo ? 'Já tem respostas: não dá para remover' : 'Remover campo'}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {campo.tipo === 'perfil' && (
          <Field label="Puxar do cadastro">
            <Select
              value={campo.origem}
              onChange={(e) => {
                const origem = e.target.value as OrigemPerfil
                const anterior = ORIGENS_PERFIL.find((o) => o.origem === campo.origem)?.rotulo
                // Se o título ainda é o padrão da origem antiga, acompanha a troca.
                set({ origem, rotulo: !campo.rotulo || campo.rotulo === anterior ? (ORIGENS_PERFIL.find((o) => o.origem === origem)?.rotulo ?? '') : campo.rotulo })
              }}
            >
              {ORIGENS_PERFIL.map((o) => (
                <option key={o.origem} value={o.origem}>
                  {o.rotulo}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={campo.tipo === 'secao' ? 'Título da seção' : 'Título do campo'}>
          <Input value={campo.rotulo} onChange={(e) => set({ rotulo: e.target.value })} placeholder={campo.tipo === 'perfil' ? 'Ex.: Nome do(a) bolsista' : 'Ex.: Carga horária presencial'} />
        </Field>
        {campo.tipo !== 'secao' && (
          <Field label="Dica (opcional)">
            <Input value={campo.ajuda ?? ''} onChange={(e) => set({ ajuda: e.target.value })} />
          </Field>
        )}
        {campo.tipo === 'textoLongo' && (
          <Field label="Máximo de linhas">
            <Input type="number" min={1} max={30} value={campo.maxLinhas ?? 5} onChange={(e) => set({ maxLinhas: Number(e.target.value) || 5 })} />
          </Field>
        )}
      </div>

      {campo.tipo === 'selecao' && (
        <div className="mt-3">
          <Field label="Opções (uma por linha)">
            <textarea
              className="min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              value={(campo.opcoes ?? []).join('\n')}
              onChange={(e) => set({ opcoes: e.target.value.split('\n') })}
            />
          </Field>
        </div>
      )}

      {campo.tipo === 'tabela' && (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Colunas (o pesquisador só adiciona linhas)</p>
          {(campo.colunas ?? []).map((col, i, cols) => (
            <div key={col.id} className="flex flex-wrap items-center gap-2">
              <Input
                className="min-w-[160px] flex-1"
                value={col.rotulo}
                placeholder="Nome da coluna"
                onChange={(e) => set({ colunas: cols.map((x, j) => (j === i ? { ...x, rotulo: e.target.value } : x)) })}
              />
              <Select
                className="w-32"
                disabled={colunasFixas?.has(col.id)}
                value={col.tipo}
                onChange={(e) => set({ colunas: cols.map((x, j) => (j === i ? { ...x, tipo: e.target.value as TipoColuna } : x)) })}
              >
                {TIPOS_COLUNA.map((t) => (
                  <option key={t.tipo} value={t.tipo}>
                    {t.rotulo}
                  </option>
                ))}
              </Select>
              <button type="button" disabled={i === 0} onClick={() => set({ colunas: trocar(cols, i, i - 1) })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" disabled={i === cols.length - 1} onClick={() => set({ colunas: trocar(cols, i, i + 1) })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800">
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" disabled={cols.length <= 1 || colunasFixas?.has(col.id)} onClick={() => set({ colunas: cols.filter((_, j) => j !== i) })} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <Button type="button" variant="secondary" icon={Plus} onClick={() => set({ colunas: [...(campo.colunas ?? []), novaColuna()] })}>
            Adicionar coluna
          </Button>
        </div>
      )}

      {campo.tipo !== 'secao' && (
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={Boolean(campo.obrigatorio)} onChange={(e) => set({ obrigatorio: e.target.checked })} />
          Preenchimento obrigatório
        </label>
      )}
    </div>
  )
}

/**
 * Montador do relatório (página inteira): campos à esquerda; assinaturas e
 * destinatários na lateral. Ao criar, cada destinatário ganha o formulário pendente.
 */
export function RelatorioModeloForm({
  pesquisadores,
  adminId,
  onFeito,
  onCancelar,
  modelo,
  travarExistentes,
}: {
  pesquisadores: Usuario[]
  adminId: string
  onFeito: (id: string) => void
  onCancelar: () => void
  /** Modo edição: carrega o relatório existente (sem escolher destinatários). */
  modelo?: ModeloRelatorio
  /** Há respostas enviadas: campos/colunas já existentes não podem ser removidos. */
  travarExistentes?: boolean
}) {
  const qc = useQueryClient()
  const editando = Boolean(modelo)
  const [titulo, setTitulo] = useState(modelo?.titulo ?? '')
  const [subtitulo, setSubtitulo] = useState(modelo?.subtitulo ?? '')
  const [campos, setCampos] = useState<CampoRelatorio[]>(modelo?.campos ?? [])
  const [ass1, setAss1] = useState(modelo?.rotuloAssinatura1 ?? 'Assinatura do(a) Bolsista')
  const [ass2, setAss2] = useState(modelo?.rotuloAssinatura2 ?? 'Assinatura do(a) Orientador(a)')
  const camposFixos = useMemo(() => new Set(travarExistentes ? (modelo?.campos ?? []).map((c) => c.id) : []), [modelo, travarExistentes])
  const colunasFixas = useMemo(
    () => new Set(travarExistentes ? (modelo?.campos ?? []).flatMap((c) => (c.colunas ?? []).map((x) => x.id)) : []),
    [modelo, travarExistentes],
  )
  const [todos, setTodos] = useState(true)
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const ativos = useMemo(() => pesquisadores.filter((u) => u.status === 'ativo'), [pesquisadores])
  const visiveis = ativos.filter((u) => u.nome.toLowerCase().includes(busca.toLowerCase()))

  const criar = useMutation({
    mutationFn: criarModeloRelatorio,
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['relatorio-modelos'] })
      qc.invalidateQueries({ queryKey: ['relatorio-envios'] })
      onFeito(id)
    },
    onError: (e) => setErro(mensagemErro(e)),
  })

  const salvar = useMutation({
    mutationFn: (n: Parameters<typeof atualizarModeloRelatorio>[1]) => atualizarModeloRelatorio(modelo!.id, n),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['relatorio-modelos'] })
      onFeito(modelo!.id)
    },
    onError: (e) => setErro(mensagemErro(e)),
  })

  function enviar() {
    setErro(null)
    const erros = validarModelo(titulo, campos)
    const limpos = campos.map((c) => ({
      ...c,
      rotulo: c.rotulo.trim(),
      opcoes: c.tipo === 'selecao' ? (c.opcoes ?? []).map((o) => o.trim()).filter(Boolean) : undefined,
    }))
    if (editando) {
      if (erros.length) return setErro(erros.join(' '))
      salvar.mutate({ titulo, subtitulo, campos: limpos, rotuloAssinatura1: ass1, rotuloAssinatura2: ass2 })
      return
    }
    const destinatarios = todos ? ativos.map((u) => u.id) : selecionados
    if (destinatarios.length === 0) erros.push('Escolha ao menos um pesquisador.')
    if (erros.length) {
      setErro(erros.join(' '))
      return
    }
    criar.mutate({
      titulo,
      subtitulo,
      campos: limpos,
      rotuloAssinatura1: ass1,
      rotuloAssinatura2: ass2,
      destinatarios,
      criadoPor: adminId,
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <div className="card grid gap-3 p-5 sm:grid-cols-2">
          <Field label="Título do relatório *">
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Relatório de Participação" />
          </Field>
          <Field label="Subtítulo (opcional)">
            <Input value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} placeholder="CINTESP.Br – Centro Brasileiro de Referência…" />
          </Field>
        </div>

        <div className="space-y-3">
          {campos.length === 0 && (
            <p className="card px-4 py-8 text-center text-sm text-slate-400">Nenhum campo ainda. Adicione pelos botões abaixo.</p>
          )}
          {campos.map((c, i) => (
            <EditorCampo
              key={c.id}
              campo={c}
              indice={i}
              total={campos.length}
              onChange={(n) => setCampos(campos.map((x) => (x.id === c.id ? n : x)))}
              onMover={(p) => setCampos(trocar(campos, i, i + p))}
              onRemover={() => setCampos(campos.filter((x) => x.id !== c.id))}
              fixo={camposFixos.has(c.id)}
              colunasFixas={colunasFixas}
            />
          ))}
        </div>

        <div className="card sticky bottom-3 flex flex-wrap items-center gap-2 p-3 shadow-lg">
          <span className="text-xs font-medium text-slate-500">Adicionar:</span>
          {TIPOS_CAMPO.map((t) => (
            <button
              key={t.tipo}
              type="button"
              title={t.descricao}
              onClick={() => setCampos([...campos, novoCampo(t.tipo as TipoCampo)])}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-brand-500/10"
            >
              <Plus className="h-3.5 w-3.5" /> {t.rotulo}
            </button>
          ))}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <div className="card space-y-3 p-4">
          <h3 className="font-semibold text-slate-900 dark:text-white">Assinaturas no PDF</h3>
          <Field label="Linha da esquerda">
            <Input value={ass1} onChange={(e) => setAss1(e.target.value)} />
          </Field>
          <Field label="Linha da direita">
            <Input value={ass2} onChange={(e) => setAss2(e.target.value)} />
          </Field>
        </div>

        {editando && (
          <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
            Quem já respondeu não perde nada: as respostas ficam guardadas. Campos novos aparecem em branco para essas pessoas, que podem editar o envio e completar
            {travarExistentes ? ' (campos e colunas que já existem não podem ser removidos).' : '.'}
          </p>
        )}
        {!editando && (
        <div className="card p-4">
          <h3 className="mb-2 font-semibold text-slate-900 dark:text-white">Enviar para</h3>
          <div className="mb-2 flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={todos} onChange={() => setTodos(true)} /> Todos ({ativos.length})
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={!todos} onChange={() => setTodos(false)} /> Selecionar
            </label>
          </div>
          {!todos && (
            <>
              <Input placeholder="Buscar pesquisador…" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-2" />
              <div className="mb-2 flex gap-3 text-xs">
                <button type="button" className="text-brand-600 hover:underline" onClick={() => setSelecionados(Array.from(new Set([...selecionados, ...visiveis.map((u) => u.id)])))}>
                  Marcar os da lista
                </button>
                <button type="button" className="text-slate-500 hover:underline" onClick={() => setSelecionados([])}>
                  Limpar
                </button>
              </div>
              <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">
                {visiveis.map((u) => (
                  <li key={u.id}>
                    <label className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800">
                      <input
                        type="checkbox"
                        checked={selecionados.includes(u.id)}
                        onChange={(e) => setSelecionados(e.target.checked ? [...selecionados, u.id] : selecionados.filter((x) => x !== u.id))}
                      />
                      {u.nome}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        )}

        {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancelar} className="flex-1">
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={criar.isPending || salvar.isPending} className="flex-1">
            {editando ? (salvar.isPending ? 'Salvando…' : 'Salvar alterações') : criar.isPending ? 'Enviando…' : `Criar e enviar (${todos ? ativos.length : selecionados.length})`}
          </Button>
        </div>
      </aside>
    </div>
  )
}
