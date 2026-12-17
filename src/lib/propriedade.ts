/**
 * PATENTES e ACORDOS DE COOPERAÇÃO (abas de "Documentos"): os dois são
 * "registros" com campos próprios e anexos. Aqui ficam a definição dos campos e
 * as regras puras (validação, vigência, importação de planilha, exportação).
 */
import { normalizarTexto, parseData } from '@/lib/planilha'

export type TipoRegistro = 'patente' | 'acordo'

export interface Anexo {
  id: string
  /** Para que serve o arquivo: 'imagem', 'carta', 'acordo', 'outros'… */
  slot: string
  nome: string
  caminho: string
  mime: string
  tamanho: number
}

export type DadosRegistro = Record<string, string>

/** Anexo gerado pelo sistema (miniatura da carta patente); não aparece nas listas nem na planilha. */
export const SLOT_CAPA = 'capa'
export const anexosVisiveis = (anexos: Anexo[]) => anexos.filter((a) => a.slot !== SLOT_CAPA)
/** Arquivo que dá a prévia: a carta patente; se o PDF foi posto em "Outros anexos", o primeiro PDF. */
export const anexoDaPrevia = (anexos: Anexo[]) =>
  anexos.find((a) => a.slot === 'carta') ?? anexos.find((a) => a.slot === 'outros' && a.mime === 'application/pdf')

export interface RegistroPI {
  id: string
  tipo: TipoRegistro
  dados: DadosRegistro
  anexos: Anexo[]
  criadoEm: string
}

export interface Opcao {
  value: string
  label: string
  /** Outras formas de escrever na planilha (normalizadas). */
  sinonimos?: string[]
}

export interface CampoRegistro {
  id: string
  rotulo: string
  tipo: 'texto' | 'longo' | 'data' | 'selecao' | 'link'
  opcoes?: Opcao[]
  obrigatorio?: boolean
  ajuda?: string
  /** Ocupa a linha inteira no formulário. */
  inteiro?: boolean
  /** Nomes de coluna reconhecidos na importação (além do rótulo). */
  sinonimos: string[]
}

export interface SlotAnexo {
  id: string
  rotulo: string
  accept: string
  multiplo?: boolean
  ajuda: string
}

export interface ModeloRegistro {
  tipo: TipoRegistro
  singular: string
  plural: string
  /** "a" para patente, "o" para acordo. */
  genero: 'a' | 'o'
  campos: CampoRegistro[]
  slots: SlotAnexo[]
  campoTitulo: string
  campoCategoria: string
  campoStatus: string
  campoFim: string
  /** Campo que identifica duplicados (além do título). */
  campoNumero: string
}

// ---------- Categorias de propriedade intelectual (INPI) ----------

export const CATEGORIAS_PATENTE: Opcao[] = [
  { value: 'pi', label: 'Patente de Invenção (PI)', sinonimos: ['pi', 'invencao', 'patente de invencao', 'patente', 'inovacao'] },
  { value: 'mu', label: 'Modelo de Utilidade (MU)', sinonimos: ['mu', 'modelo de utilidade', 'patente de modelo de utilidade'] },
  { value: 'adicao', label: 'Certificado de Adição de Invenção', sinonimos: ['certificado de adicao', 'adicao'] },
  { value: 'software', label: 'Registro de Programa de Computador', sinonimos: ['programa de computador', 'software', 'registro de computador', 'registro de software', 'rpc'] },
  { value: 'desenho', label: 'Desenho Industrial', sinonimos: ['desenho industrial', 'registro de desenho industrial', 'di'] },
  { value: 'marca', label: 'Marca', sinonimos: ['marca', 'registro de marca'] },
  { value: 'topografia', label: 'Topografia de Circuito Integrado', sinonimos: ['topografia', 'topografia de circuito integrado'] },
  { value: 'ig', label: 'Indicação Geográfica', sinonimos: ['indicacao geografica', 'ig'] },
  { value: 'outro', label: 'Outro', sinonimos: ['outro', 'outros'] },
]

export const STATUS_PATENTE: Opcao[] = [
  { value: 'elaboracao', label: 'Em elaboração', sinonimos: ['elaboracao', 'redacao'] },
  { value: 'depositado', label: 'Depositado (pedido)', sinonimos: ['depositado', 'deposito', 'pedido', 'protocolado', 'requerido', 'requerida', 'rrequerida'] },
  { value: 'publicado', label: 'Publicado', sinonimos: ['publicado'] },
  { value: 'exame', label: 'Em exame', sinonimos: ['em exame', 'exame'] },
  { value: 'concedido', label: 'Concedido / Registrado', sinonimos: ['concedido', 'concedida', 'concdedida', 'registrado', 'registrada', 'deferido', 'registro de di em vigor', 'para confeccao do folheto de registro', 'em vigor'] },
  { value: 'indeferido', label: 'Indeferido', sinonimos: ['indeferido', 'indeferida'] },
  { value: 'arquivado', label: 'Arquivado', sinonimos: ['arquivado', 'arquivada'] },
  { value: 'extinto', label: 'Extinto / Expirado', sinonimos: ['extinto', 'expirado', 'extinta', 'expirada'] },
]

export const TIPOS_ACORDO: Opcao[] = [
  { value: 'actc', label: 'Acordo de Cooperação Técnico-Científica (ACTC)', sinonimos: ['actc', 'acordo de cooperacao', 'cooperacao tecnica', 'acordo de cooperacao tecnico-cientifica'] },
  { value: 'convenio', label: 'Convênio', sinonimos: ['convenio'] },
  { value: 'aditivo', label: 'Termo aditivo', sinonimos: ['aditivo', 'termo aditivo'] },
  { value: 'memorando', label: 'Memorando de Entendimento', sinonimos: ['memorando', 'memorando de entendimento', 'mou'] },
  { value: 'sigilo', label: 'Acordo de Sigilo (NDA)', sinonimos: ['nda', 'sigilo', 'confidencialidade', 'acordo de sigilo'] },
  { value: 'servico', label: 'Prestação de serviços', sinonimos: ['prestacao de servicos', 'servico', 'contrato'] },
  { value: 'outro', label: 'Outro', sinonimos: ['outro', 'outros'] },
]

export const STATUS_ACORDO: Opcao[] = [
  { value: 'processo', label: 'Em processo', sinonimos: ['em processo', 'processo', 'em andamento'] },
  { value: 'negociacao', label: 'Em negociação', sinonimos: ['negociacao', 'em negociacao', 'minuta'] },
  { value: 'assinatura', label: 'Em assinatura', sinonimos: ['assinatura', 'em assinatura', 'tramitando', 'em tramitacao'] },
  { value: 'vigente', label: 'Vigente', sinonimos: ['vigente', 'ativo', 'assinado'] },
  { value: 'encerrado', label: 'Encerrado', sinonimos: ['encerrado', 'finalizado', 'concluido', 'vencido'] },
  { value: 'cancelado', label: 'Cancelado', sinonimos: ['cancelado', 'rescindido'] },
]

export const MODELO_PATENTE: ModeloRegistro = {
  tipo: 'patente',
  singular: 'patente',
  plural: 'patentes',
  genero: 'a',
  campoTitulo: 'titulo',
  campoCategoria: 'categoria',
  campoStatus: 'status',
  campoFim: 'vigenciaAte',
  campoNumero: 'numero',
  campos: [
    { id: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, inteiro: true, sinonimos: ['titulo da patente', 'nome', 'nome da patente', 'patente', 'invencao'] },
    { id: 'categoria', rotulo: 'Categoria', tipo: 'selecao', opcoes: CATEGORIAS_PATENTE, obrigatorio: true, sinonimos: ['tipo', 'natureza', 'modalidade', 'tipo de registro'] },
    { id: 'numero', rotulo: 'Número do pedido / registro', tipo: 'texto', ajuda: 'Ex.: BR 10 2025 000000-0', sinonimos: ['numero', 'numero do pedido', 'numero do registro', 'numero de registro', 'numero da patente', 'n do pedido', 'processo', 'protocolo'] },
    { id: 'status', rotulo: 'Situação', tipo: 'selecao', opcoes: STATUS_PATENTE, sinonimos: ['situacao', 'status', 'fase'] },
    { id: 'dataDeposito', rotulo: 'Data do depósito', tipo: 'data', sinonimos: ['deposito', 'data de deposito', 'data do pedido'] },
    { id: 'dataPublicacao', rotulo: 'Data da publicação', tipo: 'data', sinonimos: ['publicacao', 'data de publicacao'] },
    { id: 'dataConcessao', rotulo: 'Data da concessão', tipo: 'data', sinonimos: ['concessao', 'data de concessao', 'data de registro', 'data do registro'] },
    { id: 'vigenciaAte', rotulo: 'Vigência até', tipo: 'data', ajuda: 'Em branco, é calculada pela categoria e pelas datas (confira no INPI).', sinonimos: ['vigencia', 'validade', 'vigencia ate', 'valido ate', 'expiracao'] },
    { id: 'inventores', rotulo: 'Inventores / autores', tipo: 'texto', inteiro: true, sinonimos: ['inventores', 'inventor', 'autores', 'autor', 'criadores'] },
    { id: 'titulares', rotulo: 'Titulares', tipo: 'texto', inteiro: true, sinonimos: ['titulares', 'titular', 'depositante', 'depositantes', 'proprietario'] },
    { id: 'linkInpi', rotulo: 'Link (INPI ou outro)', tipo: 'link', inteiro: true, sinonimos: ['link', 'link inpi', 'url'] },
    { id: 'resumo', rotulo: 'Resumo', tipo: 'longo', inteiro: true, sinonimos: ['resumo', 'descricao'] },
    { id: 'observacoes', rotulo: 'Observações', tipo: 'longo', inteiro: true, sinonimos: ['observacoes', 'observacao', 'obs'] },
  ],
  slots: [
    { id: 'imagem', rotulo: 'Imagem (opcional)', accept: 'image/*', ajuda: 'Foto ou desenho do produto/invenção.' },
    { id: 'carta', rotulo: 'Carta patente / certificado', accept: 'application/pdf,image/*', ajuda: 'Normalmente um PDF.' },
    { id: 'outros', rotulo: 'Outros anexos', accept: '*/*', multiplo: true, ajuda: 'Relatório descritivo, comprovante de depósito, GRU…' },
  ],
}

export const MODELO_ACORDO: ModeloRegistro = {
  tipo: 'acordo',
  singular: 'acordo',
  plural: 'acordos',
  genero: 'o',
  campoTitulo: 'titulo',
  campoCategoria: 'categoria',
  campoStatus: 'status',
  campoFim: 'dataFim',
  campoNumero: 'numero',
  campos: [
    { id: 'titulo', rotulo: 'Título / objeto resumido', tipo: 'texto', obrigatorio: true, inteiro: true, sinonimos: ['titulo', 'objeto resumido', 'nome', 'acordo', 'nome do acordo'] },
    { id: 'parceiro', rotulo: 'Instituição parceira', tipo: 'texto', obrigatorio: true, sinonimos: ['parceiro', 'instituicao', 'instituicao parceira', 'empresa', 'convenente', 'participe'] },
    { id: 'cnpj', rotulo: 'CNPJ do parceiro', tipo: 'texto', sinonimos: ['cnpj'] },
    { id: 'tipoParceiro', rotulo: 'Categoria do parceiro', tipo: 'texto', ajuda: 'Ex.: Clube, PPG, Associação', sinonimos: ['categoria', 'tipo de parceiro', 'segmento'] },
    { id: 'categoria', rotulo: 'Tipo de instrumento', tipo: 'selecao', opcoes: TIPOS_ACORDO, obrigatorio: true, sinonimos: ['tipo', 'tipo de acordo', 'instrumento', 'modalidade'] },
    { id: 'numero', rotulo: 'Número / processo', tipo: 'texto', sinonimos: ['codigo', 'numero', 'processo', 'numero do processo', 'numero do acordo', 'n do acordo', 'sei'] },
    { id: 'status', rotulo: 'Situação', tipo: 'selecao', opcoes: STATUS_ACORDO, sinonimos: ['situacao', 'status'] },
    { id: 'dataAssinatura', rotulo: 'Data de assinatura', tipo: 'data', sinonimos: ['assinatura', 'data de assinatura', 'assinado em'] },
    { id: 'dataInicio', rotulo: 'Início da vigência', tipo: 'data', sinonimos: ['inicio', 'inicio da vigencia', 'data de inicio', 'vigencia inicio'] },
    { id: 'dataFim', rotulo: 'Fim da vigência', tipo: 'data', sinonimos: ['fim', 'fim da vigencia', 'termino', 'data de termino', 'data fim', 'vigencia fim', 'validade', 'vigencia'] },
    { id: 'valor', rotulo: 'Valor (se houver)', tipo: 'texto', ajuda: 'Ex.: R$ 50.000,00 ou "sem repasse"', sinonimos: ['valor', 'valor total', 'recurso'] },
    { id: 'coordenador', rotulo: 'Coordenador no CINTESP', tipo: 'texto', sinonimos: ['coordenador', 'responsavel', 'coordenador do projeto'] },
    { id: 'contato', rotulo: 'Contato no parceiro', tipo: 'texto', sinonimos: ['contato', 'email', 'contato do parceiro'] },
    { id: 'link', rotulo: 'Link (processo, Drive…)', tipo: 'link', inteiro: true, sinonimos: ['link', 'url', 'link do drive'] },
    { id: 'objeto', rotulo: 'Objeto do acordo', tipo: 'longo', inteiro: true, sinonimos: ['objeto', 'descricao', 'objetivo'] },
    { id: 'observacoes', rotulo: 'Observações', tipo: 'longo', inteiro: true, sinonimos: ['observacoes', 'observacao', 'obs'] },
  ],
  slots: [
    { id: 'acordo', rotulo: 'Acordo assinado', accept: 'application/pdf,image/*,.doc,.docx', ajuda: 'O documento principal (de preferência em PDF).' },
    { id: 'outros', rotulo: 'Aditivos, plano de trabalho e outros', accept: '*/*', multiplo: true, ajuda: 'Pode anexar vários.' },
  ],
}

export const rotuloOpcao = (campo: CampoRegistro | undefined, valor: string | undefined) =>
  campo?.opcoes?.find((o) => o.value === valor)?.label ?? valor ?? ''

export const campoDe = (m: ModeloRegistro, id: string) => m.campos.find((c) => c.id === id)

// ---------- Vigência ----------

function somarAnos(iso: string, anos: number): string {
  const [a, m, d] = iso.split('-').map(Number)
  const data = new Date(Date.UTC(a + anos, m - 1, d))
  return data.toISOString().slice(0, 10)
}

/**
 * Vigência prevista pela lei: invenção 20 anos e modelo de utilidade 15 anos do depósito
 * (Lei 9.279, art. 40); desenho industrial 10 anos do depósito, prorrogável (art. 108);
 * marca 10 anos da concessão, prorrogável (art. 133); programa de computador 50 anos a
 * partir de 1º/jan do ano seguinte (Lei 9.609); topografia 10 anos (Lei 11.484).
 */
export function vigenciaPrevista(categoria: string, deposito: string, concessao: string): string {
  if (categoria === 'pi' && deposito) return somarAnos(deposito, 20)
  if (categoria === 'mu' && deposito) return somarAnos(deposito, 15)
  if (categoria === 'desenho' && deposito) return somarAnos(deposito, 10)
  if (categoria === 'topografia' && deposito) return somarAnos(deposito, 10)
  if (categoria === 'marca' && concessao) return somarAnos(concessao, 10)
  if (categoria === 'software' && (deposito || concessao)) return `${Number((deposito || concessao).slice(0, 4)) + 50}-12-31`
  return ''
}

/** Completa o que dá para calcular (hoje: a vigência da patente). */
export function completarDados(m: ModeloRegistro, d: DadosRegistro): DadosRegistro {
  if (m.tipo !== 'patente' || d.vigenciaAte) return d
  const v = vigenciaPrevista(d.categoria, d.dataDeposito ?? '', d.dataConcessao ?? '')
  return v ? { ...d, vigenciaAte: v } : d
}

export type SituacaoPrazo = '' | 'vencido' | 'a_vencer' | 'em_dia'
export const DIAS_AVISO_VENCIMENTO = 90

export function situacaoPrazo(fim: string | undefined, hoje: Date = new Date()): SituacaoPrazo {
  if (!fim) return ''
  const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`
  if (fim < hojeIso) return 'vencido'
  const dias = (Date.parse(fim) - Date.parse(hojeIso)) / 86_400_000
  return dias <= DIAS_AVISO_VENCIMENTO ? 'a_vencer' : 'em_dia'
}

// ---------- Validação ----------

export function validarRegistro(m: ModeloRegistro, d: DadosRegistro): string[] {
  const erros: string[] = []
  for (const c of m.campos) {
    const v = (d[c.id] ?? '').trim()
    if (c.obrigatorio && !v) erros.push(`Preencha "${c.rotulo}".`)
    if (c.tipo === 'link' && v && !/^https?:\/\//i.test(v)) erros.push(`"${c.rotulo}" deve começar com http:// ou https://.`)
  }
  if (m.tipo === 'acordo' && d.dataInicio && d.dataFim && d.dataFim < d.dataInicio) erros.push('O fim da vigência é anterior ao início.')
  return erros
}

// ---------- Importação ----------

/** Casa cada campo com uma coluna da planilha (nome igual ao rótulo ou a um sinônimo). */
export function mapearColunasRegistro(m: ModeloRegistro, colunas: string[]): Record<string, string> {
  const usadas = new Set<string>()
  const mapa: Record<string, string> = {}
  for (const campo of m.campos) {
    const nomes = [campo.rotulo, ...campo.sinonimos].map(normalizarTexto)
    const achada = nomes.map((n) => colunas.find((c) => !usadas.has(c) && normalizarTexto(c) === n)).find(Boolean)
    mapa[campo.id] = achada ?? ''
    if (achada) usadas.add(achada)
  }
  return mapa
}

function casarOpcao(opcoes: Opcao[], texto: string): string | undefined {
  const t = normalizarTexto(texto)
  return opcoes.find((o) => o.value === t || normalizarTexto(o.label) === t || o.sinonimos?.includes(t))?.value
}

/** Tipo de proteção pelo número do INPI: BR 10 (invenção), 13 (adição), 20 (utilidade), 30 (desenho), 51 (programa). */
export function categoriaPeloNumero(numero: string): string {
  const n = numero.trim().toUpperCase()
  const br = n.match(/^BR[\s-]*(10|13|20|30|51)/)?.[1]
  if (br) return { '10': 'pi', '13': 'adicao', '20': 'mu', '30': 'desenho', '51': 'software' }[br]!
  // Numeração antiga do INPI: "PI 1003925-2", "MU 8900000-0", "DI 6900000-0".
  const antigo = n.match(/^(PI|MU|DI)[\s-]*\d/)?.[1]
  return antigo ? { PI: 'pi', MU: 'mu', DI: 'desenho' }[antigo]! : ''
}

export interface LinhaPlanilha {
  valores: Record<string, string>
  aba: string
  numero: number
}

/** Junta as linhas de várias abas (ex.: "Patentes" e "Desenho Industrial") numa lista só. */
export function juntarAbas(planilhas: { aba: string; colunas: string[]; linhas: Record<string, string>[]; numerosLinha: number[] }[]) {
  return {
    colunas: [...new Set(planilhas.flatMap((p) => p.colunas))],
    linhas: planilhas.flatMap((p) => p.linhas.map((valores, i): LinhaPlanilha => ({ valores, aba: p.aba, numero: p.numerosLinha[i] }))),
  }
}

/** Converte uma linha da planilha em dados do registro; `avisos` explica o que foi ajustado. */
export function linhaParaRegistro(
  m: ModeloRegistro,
  linha: Record<string, string>,
  mapa: Record<string, string>,
  aba = '',
): { dados: DadosRegistro; avisos: string[] } {
  const dados: DadosRegistro = {}
  const avisos: string[] = []
  for (const c of m.campos) {
    const bruto = (mapa[c.id] ? (linha[mapa[c.id]] ?? '') : '').trim()
    if (!bruto) continue
    if (c.tipo === 'data') {
      const iso = parseData(bruto)
      if (iso) dados[c.id] = iso
      else avisos.push(`${c.rotulo}: data "${bruto}" não reconhecida`)
    } else if (c.tipo === 'selecao') {
      const v = casarOpcao(c.opcoes ?? [], bruto)
      if (v) dados[c.id] = v
      else {
        const outro = c.opcoes?.find((o) => o.value === 'outro')
        if (outro) dados[c.id] = 'outro'
        avisos.push(`${c.rotulo}: "${bruto}" não reconhecido${outro ? ' (ficou como Outro)' : ''}`)
      }
    } else {
      // Quebras de linha perdidas no meio do texto viram espaço; autores separados por "/" viram vírgula.
      if (c.tipo === 'longo') dados[c.id] = bruto
      else if (c.id === 'inventores') dados[c.id] = bruto.split(/\s*\/\s*/).map((n) => n.replace(/\s+/g, ' ').trim()).filter(Boolean).join(', ')
      else dados[c.id] = bruto.replace(/\s+/g, ' ')
    }
  }
  // Sem categoria/tipo na planilha: assume o mais comum para não travar a importação.
  // Controle de ACTCs sem coluna de título: o parceiro identifica o acordo.
  if (m.tipo === 'acordo' && !dados.titulo && dados.parceiro) dados.titulo = `ACTC - ${dados.parceiro}`
  if (!dados.categoria) {
    dados.categoria =
      m.tipo === 'acordo'
        ? 'actc'
        : categoriaPeloNumero(dados.numero ?? '') || casarOpcao(campoDe(m, 'categoria')!.opcoes!, aba) || 'outro'
  }
  return { dados: completarDados(m, dados), avisos }
}

/** Já existe um registro com o mesmo número (ou, sem número, o mesmo título)? */
export function ehDuplicado(m: ModeloRegistro, dados: DadosRegistro, existentes: DadosRegistro[]): boolean {
  const num = normalizarTexto(dados[m.campoNumero]).replace(/[^a-z0-9]/g, '')
  const tit = normalizarTexto(dados[m.campoTitulo])
  return existentes.some((e) => {
    // O mesmo código pode estar em acordos de instituições diferentes: aí não é repetido.
    const p1 = normalizarTexto(dados.parceiro)
    const p2 = normalizarTexto(e.parceiro)
    if (p1 && p2 && p1 !== p2) return false
    const n2 = normalizarTexto(e[m.campoNumero]).replace(/[^a-z0-9]/g, '')
    if (num && n2) return num === n2
    return Boolean(tit) && normalizarTexto(e[m.campoTitulo]) === tit
  })
}

// ---------- Exportação ----------

const dataBR = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : iso)

export function valorExibicao(c: CampoRegistro, v: string | undefined): string {
  if (!v) return ''
  if (c.tipo === 'data') return dataBR(v)
  if (c.tipo === 'selecao') return rotuloOpcao(c, v)
  return v
}

/** Linhas da planilha exportada (mesmos rótulos aceitos na importação). */
export function linhasExportacao(m: ModeloRegistro, registros: RegistroPI[]): Record<string, string>[] {
  return registros.map((r) => ({
    ...Object.fromEntries(m.campos.map((c) => [c.rotulo, valorExibicao(c, r.dados[c.id])])),
    Anexos: anexosVisiveis(r.anexos).map((a) => a.nome).join('; '),
  }))
}
