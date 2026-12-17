import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Paperclip, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { salvarRegistro, TAMANHO_MAX_ANEXO_MB } from '@/data/propriedade'
import {
  completarDados,
  SLOT_CAPA,
  ehDuplicado,
  validarRegistro,
  vigenciaPrevista,
  type Anexo,
  type CampoRegistro,
  type DadosRegistro,
  type ModeloRegistro,
  type RegistroPI,
  type SlotAnexo,
} from '@/lib/propriedade'
import { gerarPrevia } from '@/lib/previaArquivo'
import { mensagemErro } from '@/lib/utils'

/** Cadastro manual / edição de um registro (página inteira dentro da aba). */
export function RegistroForm({
  modelo,
  registro,
  existentes,
  adminId,
  onSalvo,
  onCancelar,
}: {
  modelo: ModeloRegistro
  registro?: RegistroPI
  existentes: RegistroPI[]
  adminId?: string
  onSalvo: (id: string) => void
  onCancelar: () => void
}) {
  const qc = useQueryClient()
  const [dados, setDados] = useState<DadosRegistro>(registro?.dados ?? { categoria: modelo.tipo === 'patente' ? 'pi' : 'actc' })
  const [manter, setManter] = useState<Anexo[]>(registro?.anexos ?? [])
  const [novos, setNovos] = useState<{ slot: string; arquivo: File }[]>([])
  const [erro, setErro] = useState<string | null>(null)

  const set = (id: string, v: string) => setDados((d) => ({ ...d, [id]: v }))
  const sugestao = modelo.tipo === 'patente' ? vigenciaPrevista(dados.categoria, dados.dataDeposito ?? '', dados.dataConcessao ?? '') : ''
  const duplicado = ehDuplicado(
    modelo,
    dados,
    existentes.filter((r) => r.id !== registro?.id).map((r) => r.dados),
  )

  const salvar = useMutation({
    mutationFn: async () => {
      // A capa acompanha a carta patente: carta nova gera capa nova; carta retirada leva a capa junto.
      const cartaNova = novos.find((n) => n.slot === 'carta')?.arquivo
      const temCartaAntiga = manter.some((a) => a.slot === 'carta')
      const mantidos = manter.filter((a) => a.slot !== SLOT_CAPA || (temCartaAntiga && !cartaNova))
      const enviar = [...novos]
      if (cartaNova) {
        // Se o PDF não puder ser desenhado (protegido, corrompido), salva sem capa.
        const capa = await gerarPrevia(cartaNova).catch(() => null)
        if (capa) enviar.push({ slot: SLOT_CAPA, arquivo: new File([capa], 'capa.jpg', { type: 'image/jpeg' }) })
      }
      const limpos = Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v))
      return salvarRegistro({
        id: registro?.id,
        tipo: modelo.tipo,
        dados: completarDados(modelo, limpos),
        manter: mantidos,
        novos: enviar,
        remover: (registro?.anexos ?? []).filter((a) => !mantidos.some((m) => m.id === a.id)),
        criadoPor: adminId,
      })
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['propriedade', modelo.tipo] })
      onSalvo(id)
    },
    onError: (e) => setErro(mensagemErro(e)),
  })

  function enviar() {
    const erros = validarRegistro(modelo, dados)
    setErro(erros.join(' ') || null)
    if (erros.length === 0) salvar.mutate()
  }

  function escolher(slot: SlotAnexo, lista: FileList | null) {
    const arquivos = Array.from(lista ?? [])
    if (arquivos.length === 0) return
    const grande = arquivos.find((a) => a.size > TAMANHO_MAX_ANEXO_MB * 1024 * 1024)
    if (grande) return setErro(`"${grande.name}" passa de ${TAMANHO_MAX_ANEXO_MB} MB.`)
    setErro(null)
    if (slot.multiplo) setNovos((n) => [...n, ...arquivos.map((arquivo) => ({ slot: slot.id, arquivo }))])
    else {
      // Um arquivo só: o novo substitui o que havia.
      setManter((m) => m.filter((a) => a.slot !== slot.id))
      setNovos((n) => [...n.filter((x) => x.slot !== slot.id), { slot: slot.id, arquivo: arquivos[0] }])
    }
  }

  const controle = (c: CampoRegistro) => {
    const v = dados[c.id] ?? ''
    if (c.tipo === 'longo') return <Textarea rows={3} value={v} onChange={(e) => set(c.id, e.target.value)} />
    if (c.tipo === 'selecao') {
      return (
        <Select value={v} onChange={(e) => set(c.id, e.target.value)}>
          <option value="">Selecione…</option>
          {c.opcoes?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )
    }
    return <Input type={c.tipo === 'data' ? 'date' : c.tipo === 'link' ? 'url' : 'text'} value={v} onChange={(e) => set(c.id, e.target.value)} />
  }

  return (
    <div className="mx-auto max-w-4xl">
      <button type="button" onClick={onCancelar} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-white">
        {registro ? 'Editar' : modelo.genero === 'a' ? 'Nova' : 'Novo'} {modelo.singular}
      </h2>

      <div className="card mb-4 grid gap-4 p-5 sm:grid-cols-2">
        {modelo.campos.map((c) => (
          <div key={c.id} className={c.inteiro ? 'sm:col-span-2' : undefined}>
            <Field
              label={c.obrigatorio ? `${c.rotulo} *` : c.rotulo}
              hint={c.id === 'vigenciaAte' && !dados.vigenciaAte && sugestao ? `Prevista: ${sugestao.split('-').reverse().join('/')} (preenchida ao salvar).` : c.ajuda}
            >
              {controle(c)}
            </Field>
          </div>
        ))}
      </div>

      <div className="card mb-4 space-y-4 p-5">
        <h3 className="font-semibold text-slate-900 dark:text-white">Anexos</h3>
        {modelo.slots.map((slot) => {
          const antigos = manter.filter((a) => a.slot === slot.id)
          const escolhidos = novos.filter((n) => n.slot === slot.id)
          return (
            <div key={slot.id} className="rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{slot.rotulo}</p>
                  <p className="text-xs text-slate-400">{slot.ajuda}</p>
                </div>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  <Upload className="h-4 w-4" /> Escolher arquivo
                  <input
                    type="file"
                    className="sr-only"
                    accept={slot.accept}
                    multiple={slot.multiplo}
                    onChange={(e) => {
                      escolher(slot, e.target.files)
                      e.target.value = ''
                    }}
                  />
                </label>
              </div>
              {(antigos.length > 0 || escolhidos.length > 0) && (
                <ul className="mt-2 space-y-1 text-sm">
                  {antigos.map((a) => (
                    <li key={a.id} className="flex items-center gap-2">
                      <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                      <span className="min-w-0 flex-1 truncate">{a.nome}</span>
                      <button type="button" title="Remover anexo" onClick={() => setManter((m) => m.filter((x) => x.id !== a.id))} className="text-slate-400 hover:text-red-500">
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                  {escolhidos.map((n, i) => (
                    <li key={i} className="flex items-center gap-2 text-brand-700 dark:text-brand-300">
                      <Paperclip className="h-3.5 w-3.5" />
                      <span className="min-w-0 flex-1 truncate">{n.arquivo.name} (novo)</span>
                      <button type="button" title="Remover anexo" onClick={() => setNovos((l) => l.filter((x) => x !== n))} className="text-slate-400 hover:text-red-500">
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>

      {duplicado && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          Atenção: já existe um registro com o mesmo número ou título.
        </p>
      )}
      {erro && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro}</p>}

      <div className="sticky bottom-3 flex justify-end gap-2 rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
        <Button variant="secondary" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button onClick={enviar} disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </div>
  )
}
