import { describe, expect, it } from 'vitest'
import { lerLocais, sugerirLocais } from './inventarioLocais'
import type { ItemInventario } from './inventario'

const cab = (a: string) => [a, 'MARCA ', 'PATRIMONIO ', 'PATRIMONIO UFU', 'QUANTIDADE']
const matriz = [
  ['Sala 5 Armário 1'],
  cab('EQUIPAMENTO ARMARIO '),
  ['CANETA 3D', 'X', 'SEM', 'SEM', 5],
  cab('EQUIPAMENTO  Sala '),
  ['VENTILADOR', 'ELGIM', 'CINTESP', 'SEM', 1],
  ['SALA  2 / Cozinha'],
  cab('EQUIPAMENTO'),
  ['Geladeira', 'Consul', '', '', 1],
  ['Monitor', 'LG', 'E0252/25', '', 1],
  ['SALA 4'],
  cab('EQUIPAMENTO / FORA DO ARMARIO'),
  ['Monitor', 'Dell', 'E0139/23', '', 2],
  ['3 MESAS '],
]

const item = (nome: string, extra: Partial<ItemInventario> = {}): ItemInventario => ({
  id: nome,
  nome,
  statusVistoria: 'pendente',
  fotos: [],
  criadoEm: '',
  atualizadoEm: '',
  ...extra,
})

describe('lerLocais', () => {
  it('monta a localização a partir da sala e do cabeçalho', () => {
    expect(lerLocais(matriz).map((l) => `${l.nome} | ${l.local}`)).toEqual([
      'CANETA 3D | Sala 5 – Armário 1',
      'VENTILADOR | Sala 5',
      'Geladeira | Sala 2 (Cozinha)',
      'Monitor | Sala 2 (Cozinha)',
      'Monitor | Sala 4 – Fora do armário',
      '3 MESAS | Sala 4 – Fora do armário',
    ])
  })
})

describe('sugerirLocais', () => {
  const linhas = lerLocais(matriz)
  const um = (i: ItemInventario) => sugerirLocais([i], linhas)[0]

  it('casa o nome ignorando acento e maiúsculas', () => {
    expect(um(item('Canetá 3d'))).toMatchObject({ situacao: 'certo', local: 'Sala 5 – Armário 1' })
  })

  it('não chuta quando o nome está em dois lugares', () => {
    expect(um(item('Monitor'))).toMatchObject({ situacao: 'escolher', local: '' })
  })

  it('desempata pelo patrimônio', () => {
    expect(um(item('Monitor', { observacoes: 'patrimônio E0139/23' }))).toMatchObject({
      situacao: 'certo',
      local: 'Sala 4 – Fora do armário',
    })
  })

  it('sinaliza nome parecido e não encontrado', () => {
    expect(um(item('Ventiladores de mesa')).situacao).not.toBe('certo')
    expect(um(item('Geladeira Consul'))).toMatchObject({ situacao: 'parecido', local: 'Sala 2 (Cozinha)' })
    expect(um(item('Osciloscópio'))).toMatchObject({ situacao: 'nao_encontrado', local: '' })
  })
})
