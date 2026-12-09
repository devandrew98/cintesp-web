import { describe, expect, it } from 'vitest'
import {
  formatarPeriodo,
  limparRespostas,
  novoCampo,
  respostasIniciais,
  validarModelo,
  validarRespostas,
  type CampoRelatorio,
} from './relatorios'
import type { Usuario } from '@/types'

const usuario = { id: 'u1', nome: 'Maria Silva', curso: 'ADS', email: 'm@x.com', areas: [] } as unknown as Usuario

describe('relatórios', () => {
  it('modelo exige título, campos e títulos nos campos', () => {
    expect(validarModelo('', [])).toHaveLength(2)
    expect(validarModelo('R', [novoCampo('texto')])).toEqual(['Campo 1: falta o título.'])
    expect(validarModelo('R', [{ ...novoCampo('texto'), rotulo: 'Nome' }])).toEqual([])
  })

  it('campos do cadastro já vêm preenchidos e tabela começa com uma linha', () => {
    const campos: CampoRelatorio[] = [
      { ...novoCampo('perfil'), id: 'a', origem: 'curso', rotulo: 'Formação' },
      { ...novoCampo('tabela'), id: 'b', rotulo: 'Atividades' },
    ]
    const r = respostasIniciais(campos, usuario)
    expect(r.a).toBe('ADS')
    expect(r.b).toEqual([{}])
  })

  it('valida obrigatórios, período invertido e ignora linhas vazias da tabela', () => {
    const campos: CampoRelatorio[] = [
      { ...novoCampo('texto'), id: 'a', rotulo: 'Carga', obrigatorio: true },
      { ...novoCampo('periodo'), id: 'p', rotulo: 'Período' },
      { ...novoCampo('tabela'), id: 't', rotulo: 'Atividades', obrigatorio: true },
    ]
    const erros = validarRespostas(campos, { a: '', p: '2026-05-10|2026-05-01', t: [{}] })
    expect(erros).toHaveLength(3)
    const limpas = limparRespostas(campos, { t: [{ x: 'a' }, {}, { x: '' }] })
    expect(limpas.t).toEqual([{ x: 'a' }])
  })

  it('formata período', () => {
    expect(formatarPeriodo('2026-11-27|2026-07-07')).toBe('27/11/2026 a 07/07/2026')
  })
})
