import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, ExternalLink, FileText, Handshake, Lightbulb, Paperclip, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input, Select } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { ImportarRegistros } from './ImportarRegistros'
import { PreviaArquivo } from './Previa'
import { RegistroForm } from './RegistroForm'
import { excluirRegistro, listarRegistros, urlsAnexos } from '@/data/propriedade'
import { usePermissoes } from '@/hooks/usePermissoes'
import {
  anexoDaPrevia,
  anexosVisiveis,
  campoDe,
  SLOT_CAPA,
  rotuloOpcao,
  situacaoPrazo,
  valorExibicao,
  type ModeloRegistro,
  type RegistroPI,
} from '@/lib/propriedade'
import { exportarRegistros } from '@/lib/propriedadePlanilha'
import { normalizarTexto } from '@/lib/planilha'
import { mensagemErro } from '@/lib/utils'

type Tela = { nome: 'lista' } | { nome: 'importar' } | { nome: 'form'; id?: string } | { nome: 'detalhe'; id: string }

function useUrls(caminhos: string[]) {
  return useQuery({
    queryKey: ['propriedade-urls', caminhos.join('|')],
    queryFn: () => urlsAnexos(caminhos),
    enabled: caminhos.length > 0,
    staleTime: 30 * 60 * 1000,
  }).data
}

function Prazo({ modelo, registro }: { modelo: ModeloRegistro; registro: RegistroPI }) {
  const fim = registro.dados[modelo.campoFim]
  const status = registro.dados[modelo.campoStatus]
  // Encerrados/indeferidos não "vencem".
  if (!fim || ['indeferido', 'arquivado', 'extinto', 'encerrado', 'cancelado'].includes(status)) return null
  const s = situacaoPrazo(fim)
  if (s === 'vencido') return <Badge tone="red">Vigência vencida</Badge>
  if (s === 'a_vencer') return <Badge tone="amber">Vence em breve</Badge>
  return null
}

/** Capa do cartão: a imagem anexada; sem ela, a miniatura da carta patente. */
const capaDe = (r: RegistroPI) => r.anexos.find((a) => a.slot === 'imagem') ?? r.anexos.find((a) => a.slot === SLOT_CAPA)

const tomStatus = (s: string) => (['concedido', 'vigente'].includes(s) ? 'green' : ['indeferido', 'cancelado'].includes(s) ? 'red' : ['encerrado', 'extinto', 'arquivado'].includes(s) ? 'slate' : 'blue')

function SemCapa({ icone: Icone }: { icone: typeof Lightbulb }) {
  return (
    <span className="absolute inset-0 flex items-center justify-center text-slate-300 dark:text-slate-600">
      <Icone className="h-10 w-10" />
    </span>
  )
}

/** Conteúdo das abas "Patentes" e "Acordos de Cooperação - ACTC". */
export function AbaRegistros({ modelo, titulo, subtitulo }: { modelo: ModeloRegistro; titulo: string; subtitulo: string }) {
  const qc = useQueryClient()
  const { ehAdmin, perfil } = usePermissoes()
  const [tela, setTela] = useState<Tela>({ nome: 'lista' })
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('')
  const [status, setStatus] = useState('')
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [aExcluir, setAExcluir] = useState<RegistroPI | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const { data: lista = [], isLoading, error } = useQuery({ queryKey: ['propriedade', modelo.tipo], queryFn: () => listarRegistros(modelo.tipo) })
  const campoCat = campoDe(modelo, modelo.campoCategoria)!
  const campoSt = campoDe(modelo, modelo.campoStatus)!

  const filtrados = useMemo(() => {
    const q = normalizarTexto(busca)
    return lista.filter(
      (r) =>
        (!categoria || r.dados[modelo.campoCategoria] === categoria) &&
        (!status || r.dados[modelo.campoStatus] === status) &&
        (!q || normalizarTexto(Object.values(r.dados).join(' ')).includes(q)),
    )
  }, [lista, busca, categoria, status, modelo])

  const capas = filtrados.map((r) => capaDe(r)?.caminho).filter((c): c is string => Boolean(c))
  const urlsCapas = useUrls(capas)

  const excluir = useMutation({
    mutationFn: excluirRegistro,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['propriedade', modelo.tipo] })
      setTela({ nome: 'lista' })
      setMarcados(new Set())
    },
    onError: (e) => setErro(mensagemErro(e)),
  })

  const kpis = useMemo(() => {
    const ativo = modelo.tipo === 'patente' ? 'concedido' : 'vigente'
    return [
      { valor: lista.length, rotulo: `${modelo.tipo === 'patente' ? 'Patentes e registros' : 'Acordos'} no total` },
      { valor: lista.filter((r) => r.dados[modelo.campoStatus] === ativo).length, rotulo: modelo.tipo === 'patente' ? 'Concedidas / registradas' : 'Vigentes' },
      { valor: lista.filter((r) => ['vencido', 'a_vencer'].includes(situacaoPrazo(r.dados[modelo.campoFim]))).length, rotulo: 'Vencidos ou vencendo em 90 dias' },
    ]
  }, [lista, modelo])

  const selecionados = filtrados.filter((r) => marcados.has(r.id))
  const exportar = () => exportarRegistros(modelo, selecionados.length ? selecionados : filtrados).catch((e) => setErro(mensagemErro(e)))

  const dialogo = (
    <ConfirmDialog
      open={Boolean(aExcluir)}
      onClose={() => setAExcluir(null)}
      onConfirm={() => aExcluir && excluir.mutate(aExcluir)}
      title={`Excluir ${modelo.singular}`}
      message={`Excluir "${aExcluir?.dados[modelo.campoTitulo]}" e todos os anexos? Esta ação não pode ser desfeita.`}
    />
  )

  const atual = 'id' in tela ? lista.find((r) => r.id === tela.id) : undefined

  if (tela.nome === 'importar') {
    return (
      <ImportarRegistros
        modelo={modelo}
        existentes={lista}
        adminId={perfil?.id}
        onCancelar={() => setTela({ nome: 'lista' })}
        onConcluido={(n) => {
          setAviso(`${n} ${n === 1 ? modelo.singular : modelo.plural} importad${modelo.genero}${n === 1 ? '' : 's'}.`)
          setTela({ nome: 'lista' })
        }}
      />
    )
  }
  if (tela.nome === 'form') {
    return (
      <RegistroForm
        key={tela.id ?? 'novo'}
        modelo={modelo}
        registro={atual}
        existentes={lista}
        adminId={perfil?.id}
        onSalvo={(id) => setTela({ nome: 'detalhe', id })}
        onCancelar={() => setTela(tela.id ? { nome: 'detalhe', id: tela.id } : { nome: 'lista' })}
      />
    )
  }
  if (tela.nome === 'detalhe' && atual) {
    return (
      <>
        <Detalhe
          modelo={modelo}
          registro={atual}
          podeGerenciar={ehAdmin}
          onVoltar={() => setTela({ nome: 'lista' })}
          onEditar={() => setTela({ nome: 'form', id: atual.id })}
          onExcluir={() => setAExcluir(atual)}
        />
        {dialogo}
      </>
    )
  }

  return (
    <div>
      <PageHeader
        title={titulo}
        subtitle={subtitulo}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportar} disabled={filtrados.length === 0}>
              {selecionados.length ? `Exportar ${selecionados.length}` : 'Exportar planilha'}
            </Button>
            {ehAdmin && (
              <>
                <Button variant="secondary" icon={Upload} onClick={() => setTela({ nome: 'importar' })}>
                  Importar planilha
                </Button>
                <Button icon={Plus} onClick={() => setTela({ nome: 'form' })}>
                  {modelo.genero === 'a' ? 'Nova' : 'Novo'} {modelo.singular}
                </Button>
              </>
            )}
          </>
        }
      />

      {aviso && <p className="mb-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{aviso}</p>}
      {(erro || error) && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-300">{erro ?? mensagemErro(error)}</p>}

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kpis.map((k) => (
          <div key={k.rotulo} className="card p-4">
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{k.valor}</p>
            <p className="text-sm text-slate-500">{k.rotulo}</p>
          </div>
        ))}
      </div>

      <div className="card mb-4 grid gap-3 p-3 sm:grid-cols-[1fr_260px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Buscar por título, número, inventor, parceiro…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">{modelo.tipo === 'patente' ? 'Todas as categorias' : 'Todos os tipos'}</option>
          {campoCat.opcoes!.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todas as situações</option>
          {campoSt.opcoes!.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-sm text-slate-400">Carregando…</p>
      ) : filtrados.length === 0 ? (
        <div className="card px-4 py-16 text-center text-sm text-slate-500">
          {lista.length === 0 ? `Nenhum registro ainda. Cadastre ou importe uma planilha de ${modelo.plural}.` : 'Nada encontrado para os filtros.'}
        </div>
      ) : (
        <>
          <label className="mb-3 flex items-center gap-2 text-sm text-slate-500">
            <input
              type="checkbox"
              checked={selecionados.length === filtrados.length}
              onChange={(e) => setMarcados(new Set(e.target.checked ? filtrados.map((r) => r.id) : []))}
            />
            Selecionar {filtrados.length} para exportar
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtrados.map((r) => {
              const capa = capaDe(r)
              const carta = anexoDaPrevia(r.anexos)
              // Foto aparece cortada pelo meio; a carta aparece a partir do topo da página.
              const recorte = capa?.slot === 'imagem' ? 'object-center' : 'object-top'
              const Icone = modelo.tipo === 'patente' ? Lightbulb : Handshake
              return (
                <div key={r.id} className="card relative flex flex-col overflow-hidden">
                  <input
                    type="checkbox"
                    aria-label="Selecionar para exportar"
                    className="absolute left-3 top-3 z-10 h-4 w-4"
                    checked={marcados.has(r.id)}
                    onChange={(e) =>
                      setMarcados((s) => {
                        const n = new Set(s)
                        if (e.target.checked) n.add(r.id)
                        else n.delete(r.id)
                        return n
                      })
                    }
                  />
                  <button type="button" onClick={() => setTela({ nome: 'detalhe', id: r.id })} className="flex flex-1 flex-col text-left">
                    {modelo.tipo === 'patente' && (
                      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800">
                        {capa && urlsCapas?.get(capa.caminho) ? (
                          <img src={urlsCapas.get(capa.caminho)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover ${recorte}`} />
                        ) : !capa && carta ? (
                          <PreviaArquivo anexo={carta} className="absolute inset-0 h-full w-full object-cover object-top" vazio={<SemCapa icone={Icone} />} />
                        ) : (
                          <SemCapa icone={Icone} />
                        )}
                      </div>
                    )}
                    <div className={`flex flex-1 flex-col gap-2 p-4 ${modelo.tipo === 'acordo' ? 'pt-10' : ''}`}>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone="violet">{rotuloOpcao(campoCat, r.dados[modelo.campoCategoria])}</Badge>
                        {r.dados.status && <Badge tone={tomStatus(r.dados.status)}>{rotuloOpcao(campoSt, r.dados.status)}</Badge>}
                        <Prazo modelo={modelo} registro={r} />
                      </div>
                      <h3 className="line-clamp-2 break-words font-semibold text-slate-900 dark:text-white">{r.dados[modelo.campoTitulo]}</h3>
                      <p className="truncate text-xs text-slate-500">
                        {[r.dados.parceiro, r.dados.numero].filter(Boolean).join(' · ') || 'Sem número'}
                      </p>
                      <p className="mt-auto flex items-center gap-1 text-xs text-slate-400">
                        <Paperclip className="h-3.5 w-3.5" /> {anexosVisiveis(r.anexos).length} anexo(s)
                        {r.dados[modelo.campoFim] ? ` · vigência até ${r.dados[modelo.campoFim].split('-').reverse().join('/')}` : ''}
                      </p>
                    </div>
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function Detalhe({
  modelo,
  registro: r,
  podeGerenciar,
  onVoltar,
  onEditar,
  onExcluir,
}: {
  modelo: ModeloRegistro
  registro: RegistroPI
  podeGerenciar: boolean
  onVoltar: () => void
  onEditar: () => void
  onExcluir: () => void
}) {
  const urls = useUrls(r.anexos.map((a) => a.caminho))
  const imagem = r.anexos.find((a) => a.slot === 'imagem')
  const carta = anexoDaPrevia(r.anexos)
  const miniatura = r.anexos.find((a) => a.slot === SLOT_CAPA)
  const anexos = anexosVisiveis(r.anexos)
  const campoCat = campoDe(modelo, modelo.campoCategoria)!
  const campoSt = campoDe(modelo, modelo.campoStatus)!
  const preenchidos = modelo.campos.filter((c) => r.dados[c.id] && ![modelo.campoTitulo, modelo.campoCategoria, modelo.campoStatus].includes(c.id))

  return (
    <div className="mx-auto max-w-4xl">
      <button type="button" onClick={onVoltar} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-semibold text-slate-900 dark:text-white">{r.dados[modelo.campoTitulo]}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="violet">{rotuloOpcao(campoCat, r.dados[modelo.campoCategoria])}</Badge>
            {r.dados.status && <Badge tone={tomStatus(r.dados.status)}>{rotuloOpcao(campoSt, r.dados.status)}</Badge>}
            <Prazo modelo={modelo} registro={r} />
          </div>
        </div>
        {podeGerenciar && (
          <div className="flex gap-2">
            <Button variant="secondary" icon={Pencil} onClick={onEditar}>
              Editar
            </Button>
            <Button variant="secondary" icon={Trash2} onClick={onExcluir}>
              Excluir
            </Button>
          </div>
        )}
      </div>

      {imagem && urls?.get(imagem.caminho) && (
        <div className="card mb-4 flex justify-center p-3">
          <img src={urls.get(imagem.caminho)} alt="" className="max-h-80 max-w-full rounded-lg object-contain" />
        </div>
      )}

      {carta && (
        <div className="card mb-4 p-3">
          <p className="mb-2 truncate text-xs font-medium text-slate-500">
            {carta.slot === 'carta' ? 'Carta patente' : carta.nome} (1ª página)
          </p>
          <a href={urls?.get(carta.caminho)} target="_blank" rel="noopener noreferrer" title="Abrir o arquivo" className="flex justify-center">
            {miniatura && urls?.get(miniatura.caminho) ? (
              <img src={urls.get(miniatura.caminho)} alt="Prévia do arquivo" className="max-h-[32rem] max-w-full rounded-lg border border-slate-200 dark:border-slate-700" />
            ) : (
              <PreviaArquivo
                anexo={carta}
                className="max-h-[32rem] max-w-full rounded-lg border border-slate-200 dark:border-slate-700"
                vazio={<span className="py-8 text-sm text-slate-400">Abrir arquivo</span>}
              />
            )}
          </a>
        </div>
      )}

      <dl className="card mb-4 grid gap-4 p-5 text-sm sm:grid-cols-2">
        {preenchidos.map((c) => (
          <div key={c.id} className={c.inteiro ? 'sm:col-span-2' : undefined}>
            <dt className="text-xs font-medium text-slate-500">{c.rotulo}</dt>
            <dd className="whitespace-pre-wrap break-words text-slate-800 dark:text-slate-100">
              {c.tipo === 'link' && /^https?:\/\//i.test(r.dados[c.id]) ? (
                <a href={r.dados[c.id]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-600 underline">
                  Abrir link <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                valorExibicao(c, r.dados[c.id])
              )}
            </dd>
          </div>
        ))}
        {preenchidos.length === 0 && <p className="text-slate-400">Sem outras informações.</p>}
      </dl>

      <div className="card p-5">
        <h3 className="mb-3 font-semibold text-slate-900 dark:text-white">Anexos</h3>
        {anexos.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum arquivo anexado{podeGerenciar ? ' — use "Editar" para anexar.' : '.'}</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {anexos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <FileText className="h-4 w-4 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate">{a.nome}</p>
                  <p className="text-xs text-slate-400">{modelo.slots.find((s) => s.id === a.slot)?.rotulo}</p>
                </div>
                {urls?.get(a.caminho) && (
                  <a
                    href={urls.get(a.caminho)}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={a.mime === 'application/pdf' || a.mime.startsWith('image/') ? undefined : a.nome}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700"
                  >
                    Abrir
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
