import { supabase, USE_MOCK } from '@/lib/supabase'
import { listarUsuarios } from '@/data/api'
import type { CampoRelatorio, ModeloRelatorio, Respostas } from '@/lib/relatorios'

/**
 * Camada de dados dos RELATÓRIOS (formulários montados pelo administrador).
 * Tabelas/bucket/regras em docs/supabase-relatorios.sql. RLS: o administrador
 * vê tudo; o pesquisador só enxerga os modelos que recebeu e os próprios envios.
 * Em modo mock tudo fica em memória.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

export type StatusEnvioRelatorio = 'pendente' | 'enviado'

export interface EnvioRelatorio {
  id: string
  modeloId: string
  pesquisadorId: string
  pesquisadorNome?: string
  status: StatusEnvioRelatorio
  respostas: Respostas
  enviadoEm?: string
  assinadoPesquisador: boolean
  assinadoFinal: boolean
  criadoEm: string
}

export interface NovoModeloRelatorio {
  titulo: string
  subtitulo: string
  campos: CampoRelatorio[]
  rotuloAssinatura1: string
  rotuloAssinatura2: string
  /** ids dos pesquisadores que vão receber */
  destinatarios: string[]
  criadoPor?: string
}

const BUCKET = 'relatorios'
export type VersaoPdfRelatorio = 'pesquisador' | 'final'

const AVISO_SQL = 'Falta rodar docs/supabase-relatorios.sql no Supabase.'

function ehTabelaAusente(error: any): boolean {
  const msg = String(error?.message ?? '')
  return (
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    /relation .* does not exist|could not find the table/i.test(msg)
  )
}

function mapModelo(r: any): ModeloRelatorio {
  return {
    id: r.id,
    titulo: r.titulo,
    subtitulo: r.subtitulo ?? '',
    campos: (r.campos ?? []) as CampoRelatorio[],
    rotuloAssinatura1: r.rotulo_assinatura_1,
    rotuloAssinatura2: r.rotulo_assinatura_2,
    criadoEm: r.criado_em,
    encerrado: Boolean(r.encerrado),
  }
}

function mapEnvio(r: any): EnvioRelatorio {
  return {
    id: r.id,
    modeloId: r.modelo_id,
    pesquisadorId: r.pesquisador_id,
    pesquisadorNome: r.pesquisador?.nome ?? undefined,
    status: r.status,
    respostas: (r.respostas ?? {}) as Respostas,
    enviadoEm: r.enviado_em ?? undefined,
    assinadoPesquisador: Boolean(r.assinado_pesquisador),
    assinadoFinal: Boolean(r.assinado_final),
    criadoEm: r.criado_em,
  }
}

// ---------------- Mock ----------------
const mockModelos: ModeloRelatorio[] = []
const mockEnvios: EnvioRelatorio[] = []
const mockArquivos = new Map<string, Uint8Array>()
const mockFotos = new Map<string, Blob>()

const AVISO_SQL_FOTOS = 'Falta rodar docs/supabase-relatorios-fotos.sql no Supabase.'

/** Apaga as fotos enviadas num envio (pasta <envio>/fotos). */
async function removerFotosDoEnvio(envioId: string): Promise<void> {
  if (USE_MOCK || !supabase) {
    for (const k of [...mockFotos.keys()]) if (k.startsWith(`${envioId}/fotos/`)) mockFotos.delete(k)
    return
  }
  const { data } = await supabase.storage.from(BUCKET).list(`${envioId}/fotos`, { limit: 1000 })
  const caminhos = (data ?? []).map((f) => `${envioId}/fotos/${f.name}`)
  if (caminhos.length) await supabase.storage.from(BUCKET).remove(caminhos)
}

/** Caminhos de fotos citados nas respostas (campos soltos e células de tabela). */
function fotosCitadas(respostas: Respostas, envioId: string): Set<string> {
  const prefixo = `${envioId}/fotos/`
  const out = new Set<string>()
  const ver = (v: unknown) => {
    for (const p of String(v ?? '').split('|')) if (p.startsWith(prefixo)) out.add(p)
  }
  for (const v of Object.values(respostas)) {
    if (Array.isArray(v)) v.forEach((l) => Object.values(l).forEach(ver))
    else ver(v)
  }
  return out
}

/** Apaga do Storage as fotos que o pesquisador tirou do relatório (não citadas mais nas respostas). */
async function limparFotosSoltas(envioId: string, respostas: Respostas): Promise<void> {
  const usadas = fotosCitadas(respostas, envioId)
  if (USE_MOCK || !supabase) {
    for (const k of [...mockFotos.keys()]) if (k.startsWith(`${envioId}/fotos/`) && !usadas.has(k)) mockFotos.delete(k)
    return
  }
  const { data } = await supabase.storage.from(BUCKET).list(`${envioId}/fotos`, { limit: 1000 })
  const sobras = (data ?? []).map((f) => `${envioId}/fotos/${f.name}`).filter((c) => !usadas.has(c))
  if (sobras.length) await supabase.storage.from(BUCKET).remove(sobras)
}

// ---------------- Leitura ----------------

export async function listarModelosRelatorio(): Promise<ModeloRelatorio[]> {
  if (USE_MOCK || !supabase) return [...mockModelos]
  const { data, error } = await supabase.from('relatorio_modelos').select('*').order('criado_em', { ascending: false })
  if (error) {
    if (ehTabelaAusente(error)) return []
    throw error
  }
  return (data ?? []).map(mapModelo)
}

export async function listarEnviosRelatorio(): Promise<EnvioRelatorio[]> {
  if (USE_MOCK || !supabase) return [...mockEnvios]
  const { data, error } = await supabase
    .from('relatorio_envios')
    .select('*, pesquisador:pesquisador_id (nome)')
    .order('criado_em', { ascending: true })
  if (error) {
    if (ehTabelaAusente(error)) return []
    throw error
  }
  return (data ?? []).map(mapEnvio)
}

// ---------------- Admin: criar / destinatários / excluir ----------------

export async function criarModeloRelatorio(n: NovoModeloRelatorio): Promise<string> {
  if (USE_MOCK || !supabase) {
    const id = crypto.randomUUID()
    mockModelos.unshift({
      id,
      titulo: n.titulo.trim(),
      subtitulo: n.subtitulo.trim(),
      campos: n.campos,
      rotuloAssinatura1: n.rotuloAssinatura1,
      rotuloAssinatura2: n.rotuloAssinatura2,
      criadoEm: new Date().toISOString(),
      encerrado: false,
    })
    await adicionarDestinatariosRelatorio(id, n.destinatarios)
    return id
  }
  const { data, error } = await supabase
    .from('relatorio_modelos')
    .insert({
      titulo: n.titulo.trim(),
      subtitulo: n.subtitulo.trim(),
      campos: n.campos,
      rotulo_assinatura_1: n.rotuloAssinatura1.trim() || 'Assinatura do(a) Bolsista',
      rotulo_assinatura_2: n.rotuloAssinatura2.trim() || 'Assinatura do(a) Orientador(a)',
      criado_por: n.criadoPor,
    })
    .select('id')
    .single()
  if (error) {
    if (ehTabelaAusente(error)) throw new Error(AVISO_SQL)
    throw error
  }
  try {
    await adicionarDestinatariosRelatorio(data.id, n.destinatarios)
  } catch (e) {
    await supabase.from('relatorio_modelos').delete().eq('id', data.id)
    throw e
  }
  return data.id
}

/** Cria o envio (pendente) para cada pesquisador que ainda não tem. */
export async function adicionarDestinatariosRelatorio(modeloId: string, pesquisadorIds: string[]): Promise<void> {
  if (USE_MOCK || !supabase) {
    const usuarios = await listarUsuarios()
    for (const pid of pesquisadorIds) {
      if (mockEnvios.some((e) => e.modeloId === modeloId && e.pesquisadorId === pid)) continue
      mockEnvios.push({
        id: crypto.randomUUID(),
        modeloId,
        pesquisadorId: pid,
        pesquisadorNome: usuarios.find((u) => u.id === pid)?.nome,
        status: 'pendente',
        respostas: {},
        assinadoPesquisador: false,
        assinadoFinal: false,
        criadoEm: new Date().toISOString(),
      })
    }
    return
  }
  if (pesquisadorIds.length === 0) return
  const { error } = await supabase
    .from('relatorio_envios')
    .upsert(
      pesquisadorIds.map((pid) => ({ modelo_id: modeloId, pesquisador_id: pid })),
      { onConflict: 'modelo_id,pesquisador_id', ignoreDuplicates: true },
    )
  if (error) throw error
}

export interface EdicaoModeloRelatorio {
  titulo: string
  subtitulo: string
  campos: CampoRelatorio[]
  rotuloAssinatura1: string
  rotuloAssinatura2: string
}

/**
 * Edita um relatório já criado/enviado. As respostas ficam como estão (são
 * guardadas por id de campo): campos novos aparecem em branco para quem já enviou.
 */
export async function atualizarModeloRelatorio(id: string, n: EdicaoModeloRelatorio): Promise<void> {
  if (USE_MOCK || !supabase) {
    const m = mockModelos.find((x) => x.id === id)
    if (m) {
      m.titulo = n.titulo.trim()
      m.subtitulo = n.subtitulo.trim()
      m.campos = n.campos
      m.rotuloAssinatura1 = n.rotuloAssinatura1
      m.rotuloAssinatura2 = n.rotuloAssinatura2
    }
    return
  }
  const { error } = await supabase
    .from('relatorio_modelos')
    .update({
      titulo: n.titulo.trim(),
      subtitulo: n.subtitulo.trim(),
      campos: n.campos,
      rotulo_assinatura_1: n.rotuloAssinatura1.trim() || 'Assinatura do(a) Bolsista',
      rotulo_assinatura_2: n.rotuloAssinatura2.trim() || 'Assinatura do(a) Orientador(a)',
    })
    .eq('id', id)
  if (error) throw error
}

/** Cancela o envio a UM pesquisador: remove o envio, as respostas e os PDFs assinados dele. */
export async function cancelarEnvioRelatorio(envioId: string): Promise<void> {
  if (USE_MOCK || !supabase) {
    mockArquivos.delete(`${envioId}/pesquisador.pdf`)
    mockArquivos.delete(`${envioId}/final.pdf`)
    await removerFotosDoEnvio(envioId)
    const i = mockEnvios.findIndex((e) => e.id === envioId)
    if (i >= 0) mockEnvios.splice(i, 1)
    return
  }
  await removerFotosDoEnvio(envioId)
  await supabase.storage.from(BUCKET).remove([`${envioId}/pesquisador.pdf`, `${envioId}/final.pdf`])
  const { error } = await supabase.from('relatorio_envios').delete().eq('id', envioId)
  if (error) throw error
}

export async function definirEncerradoRelatorio(id: string, encerrado: boolean): Promise<void> {
  if (USE_MOCK || !supabase) {
    const m = mockModelos.find((x) => x.id === id)
    if (m) m.encerrado = encerrado
    return
  }
  const { error } = await supabase.from('relatorio_modelos').update({ encerrado }).eq('id', id)
  if (error) throw error
}

export async function excluirModeloRelatorio(id: string): Promise<void> {
  if (USE_MOCK || !supabase) {
    const ids = mockEnvios.filter((e) => e.modeloId === id).map((e) => e.id)
    for (const e of ids) {
      mockArquivos.delete(`${e}/pesquisador.pdf`)
      mockArquivos.delete(`${e}/final.pdf`)
      await removerFotosDoEnvio(e)
    }
    for (let i = mockEnvios.length - 1; i >= 0; i--) if (mockEnvios[i].modeloId === id) mockEnvios.splice(i, 1)
    const i = mockModelos.findIndex((x) => x.id === id)
    if (i >= 0) mockModelos.splice(i, 1)
    return
  }
  const { data: envios } = await supabase.from('relatorio_envios').select('id').eq('modelo_id', id)
  for (const e of envios ?? []) await removerFotosDoEnvio((e as any).id)
  const caminhos = (envios ?? []).flatMap((e: any) => [`${e.id}/pesquisador.pdf`, `${e.id}/final.pdf`])
  if (caminhos.length) await supabase.storage.from(BUCKET).remove(caminhos)
  const { error } = await supabase.from('relatorio_modelos').delete().eq('id', id)
  if (error) throw error
}

// ---------------- Pesquisador: responder ----------------

export async function enviarRespostasRelatorio(envioId: string, respostas: Respostas): Promise<void> {
  if (USE_MOCK || !supabase) {
    const e = mockEnvios.find((x) => x.id === envioId)
    if (e) {
      e.respostas = respostas
      e.status = 'enviado'
      e.enviadoEm = new Date().toISOString()
      // Mudou o conteúdo: o PDF assinado antes já não vale.
      e.assinadoPesquisador = false
      mockArquivos.delete(`${envioId}/pesquisador.pdf`)
      await limparFotosSoltas(envioId, respostas)
    }
    return
  }
  const { error } = await supabase
    .from('relatorio_envios')
    .update({ respostas, status: 'enviado', enviado_em: new Date().toISOString(), assinado_pesquisador: false })
    .eq('id', envioId)
  if (error) throw error
  // Respostas mudaram: apaga o PDF assinado antigo (se houver).
  await supabase.storage.from(BUCKET).remove([`${envioId}/pesquisador.pdf`])
  // Fotos removidas do formulário não ficam ocupando espaço (falha aqui não impede o envio).
  await limparFotosSoltas(envioId, respostas).catch(() => undefined)
}

// ---------------- PDFs assinados (assinador.iti.br) ----------------

export async function enviarPdfAssinadoRelatorio(envioId: string, versao: VersaoPdfRelatorio, bytes: Uint8Array): Promise<void> {
  const campo = versao === 'final' ? 'assinadoFinal' : 'assinadoPesquisador'
  if (USE_MOCK || !supabase) {
    mockArquivos.set(`${envioId}/${versao}.pdf`, bytes)
    const e = mockEnvios.find((x) => x.id === envioId)
    if (e) e[campo] = true
    return
  }
  const { error: eUp } = await supabase.storage
    .from(BUCKET)
    .upload(`${envioId}/${versao}.pdf`, new Blob([bytes as BlobPart], { type: 'application/pdf' }), {
      contentType: 'application/pdf',
      upsert: true,
    })
  if (eUp) throw eUp
  const { error } = await supabase
    .from('relatorio_envios')
    .update(versao === 'final' ? { assinado_final: true } : { assinado_pesquisador: true })
    .eq('id', envioId)
  if (error) throw error
}

export async function baixarPdfAssinadoRelatorio(envioId: string, versao: VersaoPdfRelatorio): Promise<Uint8Array> {
  if (USE_MOCK || !supabase) {
    const b = mockArquivos.get(`${envioId}/${versao}.pdf`)
    if (!b) throw new Error('Arquivo não encontrado.')
    return b
  }
  const { data, error } = await supabase.storage.from(BUCKET).download(`${envioId}/${versao}.pdf`)
  if (error) throw error
  return new Uint8Array(await data.arrayBuffer())
}

// ---------------- Fotos do relatório ----------------

/** Envia uma foto (já reduzida) do envio e devolve o caminho a guardar na resposta. */
export async function enviarFotoRelatorio(envioId: string, foto: Blob): Promise<string> {
  const caminho = `${envioId}/fotos/${crypto.randomUUID()}.jpg`
  if (USE_MOCK || !supabase) {
    mockFotos.set(caminho, foto)
    return caminho
  }
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, foto, { contentType: foto.type || 'image/jpeg' })
  if (error) {
    if (/row-level security|policy|not authorized|403/i.test(error.message)) throw new Error(AVISO_SQL_FOTOS)
    throw error
  }
  return caminho
}

/** Links temporários para mostrar as fotos na tela. */
export async function urlsFotosRelatorio(caminhos: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>()
  const unicos = [...new Set(caminhos)]
  if (unicos.length === 0) return mapa
  if (USE_MOCK || !supabase) {
    for (const c of unicos) {
      const b = mockFotos.get(c)
      if (b) mapa.set(c, URL.createObjectURL(b))
    }
    return mapa
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(unicos, 60 * 60)
  if (error) throw error
  for (const r of data ?? []) if (r.path && r.signedUrl) mapa.set(r.path, r.signedUrl)
  return mapa
}

/** Bytes de uma foto (para colocar no PDF). null se não existir mais. */
export async function baixarFotoRelatorio(caminho: string): Promise<Blob | null> {
  if (USE_MOCK || !supabase) return mockFotos.get(caminho) ?? null
  const { data, error } = await supabase.storage.from(BUCKET).download(caminho)
  return error ? null : data
}
