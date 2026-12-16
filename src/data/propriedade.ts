import { supabase, USE_MOCK } from '@/lib/supabase'
import type { Anexo, DadosRegistro, RegistroPI, TipoRegistro } from '@/lib/propriedade'

/**
 * Dados de PATENTES e ACORDOS. Tabela `propriedade_registros` e bucket PRIVADO
 * `propriedade` (docs/supabase-patentes-acordos.sql): quem foi liberado na plataforma lê; só o
 * administrador grava (garantido por RLS). Em modo mock tudo fica em memória.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

const BUCKET = 'propriedade'
export const TAMANHO_MAX_ANEXO_MB = 25
const AVISO_SQL = 'Falta rodar docs/supabase-patentes-acordos.sql no Supabase.'

const mockRegistros: RegistroPI[] = []
const mockArquivos = new Map<string, Blob>()

function erroAmigavel(error: any): Error {
  const msg = String(error?.message ?? '')
  if (error?.code === '42P01' || error?.code === 'PGRST205' || /could not find the table|does not exist|bucket not found/i.test(msg)) {
    return new Error(AVISO_SQL)
  }
  return error instanceof Error ? error : new Error(msg || 'Erro inesperado.')
}

const mapear = (r: any): RegistroPI => ({
  id: r.id,
  tipo: r.tipo,
  dados: (r.dados ?? {}) as DadosRegistro,
  anexos: (r.anexos ?? []) as Anexo[],
  criadoEm: r.criado_em,
})

export async function listarRegistros(tipo: TipoRegistro): Promise<RegistroPI[]> {
  if (USE_MOCK || !supabase) return mockRegistros.filter((r) => r.tipo === tipo)
  const { data, error } = await supabase.from('propriedade_registros').select('*').eq('tipo', tipo).order('criado_em', { ascending: false })
  if (error) throw erroAmigavel(error)
  return (data ?? []).map(mapear)
}

async function enviarAnexo(registroId: string, slot: string, arquivo: File): Promise<Anexo> {
  const id = crypto.randomUUID()
  const ext = arquivo.name.includes('.') ? arquivo.name.split('.').pop()!.replace(/[^\w]/g, '') : 'bin'
  const caminho = `${registroId}/${slot}-${id}.${ext}`
  if (USE_MOCK || !supabase) {
    mockArquivos.set(caminho, arquivo)
  } else {
    const { error } = await supabase.storage.from(BUCKET).upload(caminho, arquivo, { contentType: arquivo.type || undefined })
    if (error) throw erroAmigavel(error)
  }
  return { id, slot, nome: arquivo.name, caminho, mime: arquivo.type, tamanho: arquivo.size }
}

async function apagarArquivos(caminhos: string[]) {
  if (caminhos.length === 0) return
  if (USE_MOCK || !supabase) {
    caminhos.forEach((c) => mockArquivos.delete(c))
    return
  }
  await supabase.storage.from(BUCKET).remove(caminhos)
}

export interface SalvarRegistro {
  id?: string
  tipo: TipoRegistro
  dados: DadosRegistro
  /** Anexos antigos que continuam. */
  manter: Anexo[]
  novos: { slot: string; arquivo: File }[]
  /** Anexos antigos retirados (apagados só depois de salvar). */
  remover: Anexo[]
  criadoPor?: string
}

/** Cria ou atualiza: envia os arquivos novos, grava e só então apaga os retirados. */
export async function salvarRegistro(s: SalvarRegistro): Promise<string> {
  const id = s.id ?? crypto.randomUUID()
  const enviados: Anexo[] = []
  try {
    for (const n of s.novos) enviados.push(await enviarAnexo(id, n.slot, n.arquivo))
    const anexos = [...s.manter, ...enviados]
    if (USE_MOCK || !supabase) {
      const atual = mockRegistros.find((r) => r.id === id)
      if (atual) {
        atual.dados = s.dados
        atual.anexos = anexos
      } else mockRegistros.unshift({ id, tipo: s.tipo, dados: s.dados, anexos, criadoEm: new Date().toISOString() })
    } else {
      const { error } = s.id
        ? await supabase.from('propriedade_registros').update({ dados: s.dados, anexos, atualizado_em: new Date().toISOString() }).eq('id', id)
        : await supabase.from('propriedade_registros').insert({ id, tipo: s.tipo, dados: s.dados, anexos, criado_por: s.criadoPor })
      if (error) throw erroAmigavel(error)
    }
  } catch (e) {
    await apagarArquivos(enviados.map((a) => a.caminho)).catch(() => undefined)
    throw e
  }
  await apagarArquivos(s.remover.map((a) => a.caminho)).catch(() => undefined)
  return id
}

/** Importação em lote (planilha): só os dados, sem anexos. */
export async function importarRegistros(tipo: TipoRegistro, lista: DadosRegistro[], criadoPor?: string): Promise<number> {
  if (USE_MOCK || !supabase) {
    for (const dados of lista) mockRegistros.unshift({ id: crypto.randomUUID(), tipo, dados, anexos: [], criadoEm: new Date().toISOString() })
    return lista.length
  }
  const { error } = await supabase.from('propriedade_registros').insert(lista.map((dados) => ({ tipo, dados, criado_por: criadoPor })))
  if (error) throw erroAmigavel(error)
  return lista.length
}

export async function excluirRegistro(r: RegistroPI): Promise<void> {
  if (USE_MOCK || !supabase) {
    const i = mockRegistros.findIndex((x) => x.id === r.id)
    if (i >= 0) mockRegistros.splice(i, 1)
  } else {
    const { error } = await supabase.from('propriedade_registros').delete().eq('id', r.id)
    if (error) throw erroAmigavel(error)
  }
  await apagarArquivos(r.anexos.map((a) => a.caminho))
}

/** Links temporários (1 h) dos arquivos privados. */
export async function urlsAnexos(caminhos: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>()
  if (caminhos.length === 0) return mapa
  if (USE_MOCK || !supabase) {
    for (const c of caminhos) {
      const b = mockArquivos.get(c)
      if (b) mapa.set(c, URL.createObjectURL(b))
    }
    return mapa
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 60 * 60)
  if (error) throw erroAmigavel(error)
  for (const r of data ?? []) if (r.path && r.signedUrl) mapa.set(r.path, r.signedUrl)
  return mapa
}
