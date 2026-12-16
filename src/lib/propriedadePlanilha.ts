import { linhasExportacao, type ModeloRegistro, type RegistroPI } from '@/lib/propriedade'

/** Gera e baixa um .xlsx (a biblioteca só é carregada quando alguém exporta). */
async function baixarXlsx(nome: string, aba: string, cabecalho: string[], linhas: Record<string, string>[]) {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.json_to_sheet(linhas, { header: cabecalho })
  ws['!cols'] = cabecalho.map((c) => ({ wch: Math.min(Math.max(c.length, ...linhas.map((l) => (l[c] ?? '').length), 12), 60) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, aba)
  XLSX.writeFile(wb, nome)
}

const nomeAba = (m: ModeloRegistro) => (m.tipo === 'patente' ? 'Patentes' : 'Acordos')

export function exportarRegistros(m: ModeloRegistro, registros: RegistroPI[]) {
  const cabecalho = [...m.campos.map((c) => c.rotulo), 'Anexos']
  const hoje = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')
  return baixarXlsx(`${nomeAba(m)} - CINTESP - ${hoje}.xlsx`, nomeAba(m), cabecalho, linhasExportacao(m, registros))
}

/** Planilha em branco com as colunas certas, para preencher e importar. */
export function baixarModeloPlanilha(m: ModeloRegistro) {
  return baixarXlsx(`Modelo - ${nomeAba(m)}.xlsx`, nomeAba(m), m.campos.map((c) => c.rotulo), [])
}
