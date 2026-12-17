import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, FileSpreadsheet, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { importarRegistros } from '@/data/propriedade'
import { lerPlanilha } from '@/lib/planilha'
import {
  campoDe,
  ehDuplicado,
  juntarAbas,
  linhaParaRegistro,
  mapearColunasRegistro,
  rotuloOpcao,
  validarRegistro,
  type LinhaPlanilha,
  type ModeloRegistro,
  type RegistroPI,
} from '@/lib/propriedade'
import { baixarModeloPlanilha } from '@/lib/propriedadePlanilha'
import { mensagemErro } from '@/lib/utils'

/** Importar planilha: escolhe o arquivo, confere o que foi entendido e marca o que vai subir. */
export function ImportarRegistros({
  modelo,
  existentes,
  adminId,
  onConcluido,
  onCancelar,
}: {
  modelo: ModeloRegistro
  existentes: RegistroPI[]
  adminId?: string
  onConcluido: (quantos: number) => void
  onCancelar: () => void
}) {
  const qc = useQueryClient()
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [planilha, setPlanilha] = useState<{ colunas: string[]; linhas: LinhaPlanilha[]; abas: string[]; aba: string } | null>(null)
  const [mapa, setMapa] = useState<Record<string, string>>({})
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set())
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  /** Cada linha convertida, com avisos, duplicidade e o que impede de importar. */
  const calcular = (p: NonNullable<typeof planilha>, m: Record<string, string>) => {
    const jaExistem = existentes.map((r) => r.dados)
    // Linhas sem nada nas colunas importadas (ex.: só a numeração) não entram.
    const comDados = p.linhas.filter((l) => Object.values(m).some((c) => c && l.valores[c]?.trim()))
    const convertidas = comDados.map((l) => ({ ...linhaParaRegistro(modelo, l.valores, m, l.aba), aba: l.aba, numero: l.numero }))
    return convertidas.map((l, i) => ({
      ...l,
      erros: validarRegistro(modelo, l.dados),
      duplicado: ehDuplicado(modelo, l.dados, [...jaExistem, ...convertidas.slice(0, i).map((x) => x.dados)]),
    }))
  }
  const linhas = useMemo(
    () => (planilha ? calcular(planilha, mapa) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planilha, mapa, existentes],
  )

  /** Por padrão sobem as válidas que ainda não existem. */
  const marcarPadrao = (p: NonNullable<typeof planilha>, m: Record<string, string>) =>
    setMarcadas(new Set(calcular(p, m).flatMap((l, i) => (l.erros.length === 0 && !l.duplicado ? [i] : []))))

  async function ler(f: File, aba?: string) {
    setErro(null)
    setLendo(true)
    try {
      // Sem aba escolhida, lê todas e junta.
      const primeira = await lerPlanilha(f, aba)
      const outras = aba ? [] : await Promise.all(primeira.abas.filter((a) => a !== primeira.aba).map((a) => lerPlanilha(f, a)))
      const p = { ...juntarAbas([primeira, ...outras]), abas: primeira.abas, aba: aba ?? '' }
      const m = mapearColunasRegistro(modelo, p.colunas)
      setArquivo(f)
      setPlanilha(p)
      setMapa(m)
      marcarPadrao(p, m)
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setLendo(false)
    }
  }

  const validas = linhas.flatMap((l, i) => (l.erros.length === 0 ? [i] : []))
  const escolhidas = validas.filter((i) => marcadas.has(i))

  const importar = useMutation({
    mutationFn: () => importarRegistros(modelo.tipo, escolhidas.map((i) => linhas[i].dados), adminId),
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ['propriedade', modelo.tipo] })
      onConcluido(n)
    },
    onError: (e) => setErro(mensagemErro(e)),
  })

  const categoria = campoDe(modelo, modelo.campoCategoria)

  return (
    <div>
      <button type="button" onClick={onCancelar} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-white">Importar {modelo.plural}</h2>

      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">
          {lendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
          {arquivo ? 'Trocar planilha' : 'Escolher planilha (.xlsx ou .csv)'}
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) ler(f)
              e.target.value = ''
            }}
          />
        </label>
        {arquivo && <span className="min-w-0 flex-1 truncate text-sm text-slate-500">{arquivo.name}</span>}
        {planilha && planilha.abas.length > 1 && (
          <Select className="w-44" value={planilha.aba} onChange={(e) => arquivo && ler(arquivo, e.target.value || undefined)}>
            <option value="">Todas as abas</option>
            {planilha.abas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>
        )}
        <Button variant="secondary" icon={Download} onClick={() => baixarModeloPlanilha(modelo).catch((e) => setErro(mensagemErro(e)))}>
          Baixar planilha modelo
        </Button>
      </div>

      {erro && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}

      {planilha && (
        <>
          <details className="card mb-4 p-4" open={!mapa[modelo.campoTitulo]}>
            <summary className="cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-200">
              Colunas reconhecidas ({Object.values(mapa).filter(Boolean).length} de {modelo.campos.length}) — ajustar
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modelo.campos.map((c) => (
                <label key={c.id} className="text-xs text-slate-500">
                  {c.rotulo}
                  <Select
                    value={mapa[c.id] ?? ''}
                    onChange={(e) => {
                      const novo = { ...mapa, [c.id]: e.target.value }
                      setMapa(novo)
                      marcarPadrao(planilha, novo)
                    }}
                  >
                    <option value="">(não importar)</option>
                    {planilha.colunas.map((col) => (
                      <option key={col}>{col}</option>
                    ))}
                  </Select>
                </label>
              ))}
            </div>
          </details>

          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase text-slate-400 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label="Marcar todas"
                      checked={validas.length > 0 && escolhidas.length === validas.length}
                      onChange={(e) => setMarcadas(new Set(e.target.checked ? validas : []))}
                    />
                  </th>
                  <th className="px-3 py-2">Linha</th>
                  <th className="px-3 py-2">Título</th>
                  <th className="px-3 py-2">{categoria?.rotulo}</th>
                  <th className="px-3 py-2">Número</th>
                  <th className="px-3 py-2">Conferência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {linhas.map((l, i) => (
                  <tr key={i} className={l.erros.length ? 'opacity-60' : undefined}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        disabled={l.erros.length > 0}
                        checked={marcadas.has(i) && l.erros.length === 0}
                        onChange={(e) =>
                          setMarcadas((s) => {
                            const n = new Set(s)
                            if (e.target.checked) n.add(i)
                            else n.delete(i)
                            return n
                          })
                        }
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-400">
                      {planilha.abas.length > 1 ? `${l.aba} · ${l.numero}` : l.numero}
                    </td>
                    <td className="px-3 py-2">{l.dados[modelo.campoTitulo] || '—'}</td>
                    <td className="px-3 py-2">{rotuloOpcao(categoria, l.dados[modelo.campoCategoria])}</td>
                    <td className="px-3 py-2">{l.dados[modelo.campoNumero] || '—'}</td>
                    <td className="space-y-1 px-3 py-2 text-xs">
                      {l.erros.map((e) => (
                        <p key={e} className="text-red-500">{e}</p>
                      ))}
                      {l.duplicado && <Badge tone="amber">Já cadastrado ou repetido</Badge>}
                      {l.avisos.map((a) => (
                        <p key={a} className="text-amber-600 dark:text-amber-400">{a}</p>
                      ))}
                      {l.erros.length === 0 && !l.duplicado && l.avisos.length === 0 && <Badge tone="green">Ok</Badge>}
                    </td>
                  </tr>
                ))}
                {linhas.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                      A planilha não tem linhas preenchidas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="sticky bottom-3 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
            <p className="text-sm text-slate-500">
              {escolhidas.length} de {linhas.length} selecionad{modelo.genero}s. Os anexos são adicionados depois, em cada registro.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={onCancelar}>
                Cancelar
              </Button>
              <Button disabled={escolhidas.length === 0 || importar.isPending} onClick={() => importar.mutate()}>
                {importar.isPending ? 'Importando…' : `Importar ${escolhidas.length}`}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
