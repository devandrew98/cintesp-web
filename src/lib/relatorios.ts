import { contarLinhas } from '@/lib/linhasTexto'
import type { Usuario } from '@/types'

/**
 * Relatórios montados pelo administrador: o modelo é uma lista de CAMPOS;
 * cada pesquisador responde um "envio" desse modelo. Aqui ficam os tipos e as
 * regras puras (validação, valores iniciais, formatação) — sem tela nem banco.
 */

export type TipoCampo =
  | 'secao'
  | 'perfil'
  | 'texto'
  | 'textoLongo'
  | 'numero'
  | 'data'
  | 'periodo'
  | 'selecao'
  | 'tabela'
  | 'fotos'

/** De onde o campo "do cadastro" puxa o valor inicial (o pesquisador ainda pode ajustar). */
export type OrigemPerfil = 'nome' | 'curso' | 'email' | 'cpf' | 'instituicao' | 'funcao' | 'areas'

export type TipoColuna = 'texto' | 'data' | 'periodo' | 'numero' | 'fotos'

export interface ColunaTabela {
  id: string
  rotulo: string
  tipo: TipoColuna
}

export interface CampoRelatorio {
  id: string
  tipo: TipoCampo
  /** Título do campo (ex.: "Nome do(a) bolsista"). Na seção, é o título da seção. */
  rotulo: string
  /** Dica pequena mostrada abaixo do campo no formulário. */
  ajuda?: string
  obrigatorio?: boolean
  origem?: OrigemPerfil
  opcoes?: string[]
  colunas?: ColunaTabela[]
  /** Texto longo: limite de linhas (informativo, como o "máximo 5 linhas" do modelo). */
  maxLinhas?: number
}

export type LinhaTabela = Record<string, string>
/** Texto/número/data/seleção = string; fotos = caminhos separados por "|"; período = "yyyy-mm-dd|yyyy-mm-dd"; tabela = linhas. */
export type Resposta = string | LinhaTabela[]
export type Respostas = Record<string, Resposta>

export interface ModeloRelatorio {
  id: string
  titulo: string
  subtitulo: string
  campos: CampoRelatorio[]
  rotuloAssinatura1: string
  rotuloAssinatura2: string
  criadoEm: string
  encerrado: boolean
}

export const TIPOS_CAMPO: { tipo: TipoCampo; rotulo: string; descricao: string }[] = [
  { tipo: 'secao', rotulo: 'Título de seção', descricao: 'Separa o relatório em partes (ex.: "Dados do(a) bolsista")' },
  { tipo: 'perfil', rotulo: 'Dado do cadastro', descricao: 'Já vem preenchido: nome, formação, e-mail, CPF…' },
  { tipo: 'texto', rotulo: 'Texto curto', descricao: 'Uma linha de resposta' },
  { tipo: 'textoLongo', rotulo: 'Texto longo', descricao: 'Parágrafo (ex.: descrição do projeto)' },
  { tipo: 'numero', rotulo: 'Número', descricao: 'Valor numérico' },
  { tipo: 'data', rotulo: 'Data', descricao: 'Uma data' },
  { tipo: 'periodo', rotulo: 'Período', descricao: 'De uma data até outra' },
  { tipo: 'selecao', rotulo: 'Lista de opções', descricao: 'Escolher uma opção' },
  { tipo: 'tabela', rotulo: 'Tabela', descricao: 'Várias linhas (ex.: atividades desenvolvidas)' },
  { tipo: 'fotos', rotulo: 'Fotos', descricao: 'O pesquisador envia fotos (ex.: registro das atividades)' },
]

export const ORIGENS_PERFIL: { origem: OrigemPerfil; rotulo: string }[] = [
  { origem: 'nome', rotulo: 'Nome' },
  { origem: 'curso', rotulo: 'Formação / curso' },
  { origem: 'email', rotulo: 'E-mail' },
  { origem: 'cpf', rotulo: 'CPF' },
  { origem: 'instituicao', rotulo: 'Instituição' },
  { origem: 'funcao', rotulo: 'Função' },
  { origem: 'areas', rotulo: 'Áreas de atuação' },
]

export const TIPOS_COLUNA: { tipo: TipoColuna; rotulo: string }[] = [
  { tipo: 'texto', rotulo: 'Texto' },
  { tipo: 'data', rotulo: 'Data' },
  { tipo: 'periodo', rotulo: 'Período' },
  { tipo: 'numero', rotulo: 'Número' },
  { tipo: 'fotos', rotulo: 'Fotos' },
]

export const rotuloTipoCampo = (t: TipoCampo) => TIPOS_CAMPO.find((x) => x.tipo === t)?.rotulo ?? t

const novoId = () => crypto.randomUUID().slice(0, 8)

export function novoCampo(tipo: TipoCampo): CampoRelatorio {
  const base: CampoRelatorio = { id: novoId(), tipo, rotulo: '' }
  if (tipo === 'perfil') return { ...base, origem: 'nome', rotulo: 'Nome', obrigatorio: true }
  if (tipo === 'selecao') return { ...base, opcoes: ['Opção 1', 'Opção 2'] }
  if (tipo === 'textoLongo') return { ...base, maxLinhas: 5 }
  if (tipo === 'tabela') {
    return {
      ...base,
      colunas: [
        { id: novoId(), rotulo: 'Atividade', tipo: 'texto' },
        { id: novoId(), rotulo: 'Descrição da atividade', tipo: 'texto' },
        { id: novoId(), rotulo: 'Data da atividade (período)', tipo: 'periodo' },
      ],
    }
  }
  return base
}

export function novaColuna(): ColunaTabela {
  return { id: novoId(), rotulo: '', tipo: 'texto' }
}

/** Valor do cadastro para um campo "dado do cadastro". */
export function valorPerfil(origem: OrigemPerfil | undefined, u: Usuario | undefined): string {
  if (!u || !origem) return ''
  switch (origem) {
    case 'nome':
      return u.nome ?? ''
    case 'curso':
      return u.curso ?? ''
    case 'email':
      return u.email ?? ''
    case 'cpf':
      return u.cpf ?? ''
    case 'instituicao':
      return u.instituicao?.nome ?? ''
    case 'funcao':
      return u.funcao?.nome ?? ''
    case 'areas':
      return (u.areas ?? []).map((a) => a.nome).join(', ')
  }
}

/** Respostas de partida: campos do cadastro já preenchidos; tabela com uma linha vazia. */
export function respostasIniciais(campos: CampoRelatorio[], u: Usuario | undefined, atuais: Respostas = {}): Respostas {
  const r: Respostas = {}
  for (const c of campos) {
    if (c.tipo === 'secao') continue
    if (c.id in atuais) {
      r[c.id] = atuais[c.id]
    } else if (c.tipo === 'perfil') {
      r[c.id] = valorPerfil(c.origem, u)
    } else if (c.tipo === 'tabela') {
      r[c.id] = [{}]
    } else {
      r[c.id] = ''
    }
  }
  return r
}

// ---------- Fotos ("caminho1|caminho2") ----------

/** Máximo de fotos por campo solto e por célula de tabela. */
export const MAX_FOTOS_CAMPO = 10
export const MAX_FOTOS_CELULA = 4

export const listarFotos = (v: string | undefined): string[] => (v ?? '').split('|').map((x) => x.trim()).filter(Boolean)
export const juntarFotos = (caminhos: string[]): string => caminhos.join('|')

/** Todos os caminhos de fotos usados nas respostas (campos soltos e células de tabela). */
export function caminhosDeFotos(campos: CampoRelatorio[], r: Respostas): string[] {
  const out: string[] = []
  for (const c of campos) {
    const v = r[c.id]
    if (c.tipo === 'fotos' && typeof v === 'string') out.push(...listarFotos(v))
    if (c.tipo === 'tabela' && Array.isArray(v)) {
      for (const col of c.colunas ?? []) {
        if (col.tipo !== 'fotos') continue
        for (const l of v) out.push(...listarFotos(l[col.id]))
      }
    }
  }
  return out
}

// ---------- Período ("de|até") ----------

export function juntarPeriodo(de: string, ate: string): string {
  return de || ate ? `${de}|${ate}` : ''
}
export function separarPeriodo(v: string | undefined): { de: string; ate: string } {
  const [de = '', ate = ''] = (v ?? '').split('|')
  return { de, ate }
}
const dataBR = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return a && m && d ? `${d}/${m}/${a}` : iso
}
export function formatarPeriodo(v: string | undefined): string {
  const { de, ate } = separarPeriodo(v)
  if (de && ate) return `${dataBR(de)} a ${dataBR(ate)}`
  return dataBR(de || ate)
}

/** Texto de exibição de um valor simples conforme o tipo (data → dd/mm/aaaa, período → "a a b"). */
export function formatarValor(tipo: TipoCampo | TipoColuna, v: string | undefined): string {
  if (!v) return ''
  if (tipo === 'data') return dataBR(v)
  if (tipo === 'periodo') return formatarPeriodo(v)
  if (tipo === 'fotos') {
    const n = listarFotos(v).length
    return n ? `${n} foto${n > 1 ? 's' : ''}` : ''
  }
  return v
}

// ---------- Validação ----------

/** Erros do MODELO (antes de enviar aos pesquisadores). Vazio = ok. */
export function validarModelo(titulo: string, campos: CampoRelatorio[]): string[] {
  const erros: string[] = []
  if (!titulo.trim()) erros.push('Dê um título ao relatório.')
  if (campos.length === 0) erros.push('Adicione ao menos um campo.')
  campos.forEach((c, i) => {
    const n = i + 1
    if (!c.rotulo.trim()) erros.push(`Campo ${n}: falta o título.`)
    if (c.tipo === 'selecao' && (c.opcoes ?? []).filter((o) => o.trim()).length < 2) {
      erros.push(`Campo ${n}: a lista precisa de ao menos 2 opções.`)
    }
    if (c.tipo === 'tabela') {
      const cols = c.colunas ?? []
      if (cols.length === 0) erros.push(`Campo ${n}: a tabela precisa de ao menos 1 coluna.`)
      if (cols.some((x) => !x.rotulo.trim())) erros.push(`Campo ${n}: toda coluna da tabela precisa de nome.`)
    }
  })
  return erros
}

const vazio = (v: Resposta | undefined) => (typeof v === 'string' ? !v.trim() : !v || v.length === 0)

/** Linha da tabela sem nenhuma célula preenchida. */
const linhaVazia = (l: LinhaTabela) => Object.values(l).every((x) => !String(x ?? '').trim())

/** Remove linhas totalmente vazias das tabelas (usado ao enviar e ao gerar o PDF). */
export function limparRespostas(campos: CampoRelatorio[], r: Respostas): Respostas {
  const out: Respostas = { ...r }
  for (const c of campos) {
    const v = out[c.id]
    if (c.tipo === 'tabela' && Array.isArray(v)) out[c.id] = v.filter((l) => !linhaVazia(l))
  }
  return out
}

/** Erros ao ENVIAR as respostas. Vazio = pode enviar. */
export function validarRespostas(campos: CampoRelatorio[], respostas: Respostas): string[] {
  const erros: string[] = []
  for (const c of campos) {
    if (c.tipo === 'secao') continue
    const v = respostas[c.id]
    if (c.obrigatorio && vazio(c.tipo === 'tabela' && Array.isArray(v) ? v.filter((l) => !linhaVazia(l)) : v)) {
      erros.push(`Preencha "${c.rotulo}".`)
      continue
    }
    if (c.tipo === 'textoLongo' && c.maxLinhas && typeof v === 'string' && contarLinhas(v) > c.maxLinhas) {
      erros.push(`"${c.rotulo}": o texto passa do limite de ${c.maxLinhas} linhas.`)
    }
    if (c.tipo === 'periodo' && typeof v === 'string' && v) {
      const { de, ate } = separarPeriodo(v)
      if (de && ate && ate < de) erros.push(`"${c.rotulo}": a data final é anterior à inicial.`)
    }
    if (c.tipo === 'tabela' && Array.isArray(v)) {
      v.forEach((linha, i) => {
        const p = c.colunas?.find((col) => col.tipo === 'periodo')
        if (!p || !linha[p.id]) return
        const { de, ate } = separarPeriodo(linha[p.id])
        if (de && ate && ate < de) erros.push(`"${c.rotulo}", linha ${i + 1}: a data final é anterior à inicial.`)
      })
    }
  }
  return erros
}

/** Quantos campos pedem resposta (para mostrar "x de y preenchidos"). */
export function camposRespondiveis(campos: CampoRelatorio[]): CampoRelatorio[] {
  return campos.filter((c) => c.tipo !== 'secao')
}

/** Nome de arquivo seguro, ex.: "Relatório de Participação - Maria Silva.pdf". */
export function nomeArquivoRelatorio(titulo: string, pesquisador: string, ext = 'pdf'): string {
  const limpo = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `${limpo(titulo)} - ${limpo(pesquisador)}.${ext}`
}
