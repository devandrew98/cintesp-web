import { describe, expect, it } from 'vitest'
import {
  anexoDaPrevia,
  categoriaPeloNumero,
  completarDados,
  ehDuplicado,
  linhaParaRegistro,
  mapearColunasRegistro,
  MODELO_ACORDO,
  MODELO_PATENTE,
  situacaoPrazo,
  validarRegistro,
  vigenciaPrevista,
} from './propriedade'

describe('patentes e acordos', () => {
  it('calcula a vigência por categoria', () => {
    expect(vigenciaPrevista('pi', '2025-03-10', '')).toBe('2045-03-10')
    expect(vigenciaPrevista('mu', '2025-03-10', '')).toBe('2040-03-10')
    expect(vigenciaPrevista('marca', '2024-01-01', '2025-06-02')).toBe('2035-06-02')
    expect(vigenciaPrevista('software', '2025-03-10', '')).toBe('2075-12-31')
    expect(completarDados(MODELO_PATENTE, { categoria: 'pi', dataDeposito: '2025-01-01', vigenciaAte: '2030-01-01' }).vigenciaAte).toBe('2030-01-01')
  })

  it('reconhece colunas, datas e categorias da planilha', () => {
    const mapa = mapearColunasRegistro(MODELO_PATENTE, ['Nome da patente', 'Tipo', 'Número do pedido', 'Data de depósito'])
    const { dados, avisos } = linhaParaRegistro(
      MODELO_PATENTE,
      { 'Nome da patente': 'Cadeira', Tipo: 'Software', 'Número do pedido': 'BR 51 2025 000001-0', 'Data de depósito': '10/03/2025' },
      mapa,
    )
    expect(dados).toMatchObject({ titulo: 'Cadeira', categoria: 'software', dataDeposito: '2025-03-10', vigenciaAte: '2075-12-31' })
    expect(avisos).toEqual([])
  })

  it('categoria desconhecida vira "Outro" com aviso', () => {
    const r = linhaParaRegistro(MODELO_PATENTE, { Título: 'X', Categoria: 'zzz' }, mapearColunasRegistro(MODELO_PATENTE, ['Título', 'Categoria']))
    expect(r.dados.categoria).toBe('outro')
    expect(r.avisos).toHaveLength(1)
  })

  it('acha duplicado por número (ignorando pontuação) ou por título', () => {
    expect(ehDuplicado(MODELO_PATENTE, { titulo: 'A', numero: 'BR10-2025' }, [{ titulo: 'B', numero: 'br 10 2025' }])).toBe(true)
    expect(ehDuplicado(MODELO_PATENTE, { titulo: 'Ação' }, [{ titulo: 'acao' }])).toBe(true)
    expect(ehDuplicado(MODELO_PATENTE, { titulo: 'A', numero: '1' }, [{ titulo: 'A', numero: '2' }])).toBe(false)
  })

  it('valida acordo e prazo', () => {
    expect(validarRegistro(MODELO_ACORDO, { titulo: 't', parceiro: 'UFU', categoria: 'actc', dataInicio: '2026-01-02', dataFim: '2026-01-01' })).toHaveLength(1)
    const hoje = new Date(2026, 11, 16)
    expect(situacaoPrazo('2026-12-15', hoje)).toBe('vencido')
    expect(situacaoPrazo('2027-01-30', hoje)).toBe('a_vencer')
    expect(situacaoPrazo('2028-01-01', hoje)).toBe('em_dia')
  })

  it('entende a planilha do CINTESP: sem coluna de categoria e com situações escritas de outro jeito', () => {
    const colunas = ['NÚMERO DE REGISTRO', 'TÍTULO', 'DATA DE DEPÓSITO', 'DATA DE PUBLICAÇÃO', 'DATA DE CONCESSÃO', 'STATUS', 'AUTORES']
    const mapa = mapearColunasRegistro(MODELO_PATENTE, colunas)
    const r = linhaParaRegistro(
      MODELO_PATENTE,
      { 'NÚMERO DE REGISTRO': 'BR 30 2025 000232 0', TÍTULO: '\nBancada', 'DATA DE PUBLICAÇÃO': '2025-02-01', STATUS: 'Para confecção do folheto de registro', AUTORES: 'Ana / Bia / \nCaio' },
      mapa,
      'Desenho Industrial',
    )
    expect(r.dados).toMatchObject({ categoria: 'desenho', status: 'concedido', dataPublicacao: '2025-02-01', inventores: 'Ana, Bia, Caio' })
    expect(r.avisos).toEqual([])
    expect(['BR-102016008499-7 A2', 'BR-202015020471-Y1', 'PI 1003925-2', '123'].map(categoriaPeloNumero)).toEqual(['pi', 'mu', 'pi', ''])
  })

  it('entende o controle de ACTCs: sem título, com código repetido entre instituições', () => {
    const mapa = mapearColunasRegistro(MODELO_ACORDO, ['Nº', 'Código', 'Instituição', 'Categoria', 'Status', 'Data de Assinatura', 'Vigência'])
    const ler = (parceiro: string) =>
      linhaParaRegistro(MODELO_ACORDO, { 'Nº': '1', Código: 'CL 01/2024', Instituição: parceiro, Categoria: 'Clube', Status: 'Em processo', Vigência: '2026-07-16' }, mapa)
    const a = ler('Praia Clube')
    expect(a.dados).toMatchObject({ titulo: 'ACTC - Praia Clube', numero: 'CL 01/2024', tipoParceiro: 'Clube', categoria: 'actc', status: 'processo', dataFim: '2026-07-16' })
    expect(a.avisos).toEqual([])
    expect(ehDuplicado(MODELO_ACORDO, ler('PPGEB').dados, [a.dados])).toBe(false)
    expect(ehDuplicado(MODELO_ACORDO, a.dados, [a.dados])).toBe(true)
  })

  it('escolhe a carta para a prévia; sem ela, um PDF dos outros anexos', () => {
    const a = (slot: string, mime: string) => ({ id: slot, slot, nome: 'x', caminho: 'x', mime, tamanho: 1 })
    expect(anexoDaPrevia([a('outros', 'application/pdf'), a('carta', 'application/pdf')])?.slot).toBe('carta')
    expect(anexoDaPrevia([a('outros', 'application/pdf')])?.slot).toBe('outros')
    expect(anexoDaPrevia([a('outros', 'application/zip'), a('imagem', 'image/png')])).toBeUndefined()
  })
})
