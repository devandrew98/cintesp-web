import type { ItemInventario } from '@/lib/inventario'

/**
 * Preenche SÓ a localização dos itens a partir da planilha "Salas e Armários",
 * organizada em blocos: título da sala ("SALA 4"), cabeçalho do local
 * ("EQUIPAMENTO / ARMÁRIO 1 | MARCA | …") e, abaixo, os itens.
 */

export interface LinhaLocal {
  linha: number
  nome: string
  local: string
  /** Códigos de patrimônio que identificam o bem (sem "SEM", "-", etc.). */
  codigos: string[]
  quantidade?: number
}

export function normalizarNome(texto: string | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const celula = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()

const ACENTOS: Record<string, string> = {
  armario: 'armário',
  armarios: 'armários',
  eletronica: 'eletrônica',
  coordenacao: 'coordenação',
}

/** "FORA DO ARMARIO" → "Fora do armário". */
function frase(texto: string): string {
  const t = texto
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((p) => ACENTOS[normalizarNome(p)] ?? p)
    .join(' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Códigos úteis numa célula de patrimônio ("E0261/25; E0260/25" → 2). Precisa ter dígito e 4+ caracteres. */
export function codigosDe(valor: string): string[] {
  return valor
    .split(/[;,]/)
    .map((c) => c.replace(/\(.*?\)/g, '').replace(/\s+/g, '').toUpperCase())
    .filter((c) => c.length >= 4 && /\d/.test(c))
}

/** Lê a matriz (linhas × colunas) da planilha em blocos. */
export function lerLocais(matriz: unknown[][]): LinhaLocal[] {
  const itens: LinhaLocal[] = []
  let sala = ''
  /** Local citado no próprio título ("Sala 5 Armário 1", "Sala 7 fora dos armários"). */
  let doTitulo = ''
  let local = ''

  matriz.forEach((linha, i) => {
    const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((k) => celula(linha?.[k]))

    if (/^equipamento/i.test(a) && /^marca/i.test(b)) {
      const sub = a.replace(/^equipamento/i, '').replace(/^[\s/]+/, '').trim()
      const n = normalizarNome(sub)
      if (n === 'sala') local = ''
      else if (!n) local = doTitulo
      else if (n === 'armario' && normalizarNome(doTitulo).startsWith('armario')) local = doTitulo
      else local = frase(sub)
      return
    }

    const titulo = !b && !c && !d && !e ? /^(sala|corredor)\s*(\d+)\s*(.*)$/i.exec(a) : null
    if (titulo) {
      const resto = titulo[3].trim()
      sala = `${frase(titulo[1])} ${titulo[2]}`
      doTitulo = ''
      local = ''
      if (resto.startsWith('/')) sala += ` (${resto.replace(/^\/\s*/, '')})`
      else if (resto) doTitulo = local = frase(resto)
      return
    }

    if (!a || !sala) return
    const qtd = Number(e)
    itens.push({
      linha: i + 1,
      nome: a,
      local: local ? `${sala} – ${local}` : sala,
      codigos: [...codigosDe(c), ...codigosDe(d)],
      quantidade: Number.isInteger(qtd) && qtd > 0 ? qtd : undefined,
    })
  })
  return itens
}

export type SituacaoLocal = 'certo' | 'escolher' | 'parecido' | 'nao_encontrado'

export interface SugestaoLocal {
  item: ItemInventario
  situacao: SituacaoLocal
  /** Localização proposta (vazio = a pessoa precisa escolher). */
  local: string
  /** Locais da planilha que batem com o nome (para escolher). */
  candidatos: string[]
  /** Nome na planilha, quando é só parecido. */
  nomePlanilha?: string
}

const unicos = (v: string[]) => [...new Set(v)]

/** Semelhança por palavras (0–1), ignorando plural simples. */
function semelhanca(a: string, b: string): number {
  const palavras = (t: string) => new Set(t.split(' ').filter((p) => p.length > 1).map((p) => p.replace(/s$/, '')))
  const x = palavras(a)
  const y = palavras(b)
  if (x.size === 0 || y.size === 0) return 0
  const comuns = [...x].filter((p) => y.has(p)).length
  return (2 * comuns) / (x.size + y.size)
}

/**
 * Para cada item do inventário, propõe a localização pelo NOME. Quando o mesmo
 * nome está em vários lugares, desempata por patrimônio e depois por quantidade;
 * se ainda sobrar dúvida, não chuta.
 */
export function sugerirLocais(itens: ItemInventario[], linhas: LinhaLocal[]): SugestaoLocal[] {
  const porNome = new Map<string, LinhaLocal[]>()
  for (const l of linhas) {
    const n = normalizarNome(l.nome)
    porNome.set(n, [...(porNome.get(n) ?? []), l])
  }

  return itens.map((item): SugestaoLocal => {
    const nome = normalizarNome(item.nome)
    const texto = [item.nome, item.numeroSerie, item.observacoes].join(' ').replace(/\s+/g, '').toUpperCase()
    const porCodigo = unicos(linhas.filter((l) => l.codigos.some((c) => texto.includes(c))).map((l) => l.local))
    const mesmas = porNome.get(nome) ?? []
    const candidatos = unicos(mesmas.map((l) => l.local))

    if (candidatos.length === 1) return { item, situacao: 'certo', local: candidatos[0], candidatos }

    if (candidatos.length > 1) {
      const doCodigo = candidatos.filter((c) => porCodigo.includes(c))
      if (doCodigo.length === 1) return { item, situacao: 'certo', local: doCodigo[0], candidatos }
      const daQtd = unicos(mesmas.filter((l) => l.quantidade === (item.quantidade ?? 1)).map((l) => l.local))
      return { item, situacao: 'escolher', local: '', candidatos: daQtd.length ? unicos([...daQtd, ...candidatos]) : candidatos }
    }

    if (porCodigo.length === 1) return { item, situacao: 'certo', local: porCodigo[0], candidatos: porCodigo }

    let melhor = 0
    let parecidas: LinhaLocal[] = []
    for (const [n, ls] of porNome) {
      const s = semelhanca(nome, n)
      if (s > melhor) [melhor, parecidas] = [s, ls]
      else if (s === melhor) parecidas = [...parecidas, ...ls]
    }
    if (melhor >= 0.6) {
      const locais = unicos(parecidas.map((l) => l.local))
      return {
        item,
        situacao: 'parecido',
        local: locais.length === 1 ? locais[0] : '',
        candidatos: locais,
        nomePlanilha: unicos(parecidas.map((l) => l.nome)).slice(0, 3).join(' / '),
      }
    }
    return { item, situacao: 'nao_encontrado', local: '', candidatos: [] }
  })
}

/** Lê o arquivo e devolve a 1ª aba que estiver no formato de blocos. */
export async function lerPlanilhaDeLocais(arquivo: File): Promise<LinhaLocal[]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array' })
  for (const nome of wb.SheetNames) {
    const linhas = lerLocais(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nome], { header: 1, defval: '' }))
    if (linhas.length > 0) return linhas
  }
  throw new Error('Não encontrei salas e itens nessa planilha. Esperado: título "SALA 1", cabeçalho "EQUIPAMENTO | MARCA …" e os itens abaixo.')
}
