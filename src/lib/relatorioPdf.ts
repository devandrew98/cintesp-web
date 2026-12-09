import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import JSZip from 'jszip'
import { PDFDocument } from 'pdf-lib'
import { carregarPapelTimbrado, MARGEM } from '@/lib/consignadoPdf'
import {
  formatarValor,
  limparRespostas,
  nomeArquivoRelatorio,
  type CampoRelatorio,
  type LinhaTabela,
  type ModeloRelatorio,
  type Respostas,
} from '@/lib/relatorios'

/**
 * PDF do relatório preenchido, no papel timbrado do CINTESP.Br (mesmo fundo do
 * termo de empréstimo). Termina com "Local e data" e as linhas de assinatura —
 * deixando espaço em branco acima delas para o carimbo do assinador.iti.br.
 */

const AZUL: [number, number, number] = [0, 31, 62]
const TEXTO: [number, number, number] = [30, 41, 59]

export interface DadosPdfRelatorio {
  modelo: Pick<ModeloRelatorio, 'titulo' | 'subtitulo' | 'campos' | 'rotuloAssinatura1' | 'rotuloAssinatura2'>
  respostas: Respostas
  /** Data do envio (ou de hoje, se ainda não enviou). */
  data?: Date
  local?: string
}

export async function gerarPdfRelatorio(dados: DadosPdfRelatorio): Promise<Uint8Array> {
  const papel = await carregarPapelTimbrado()
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const contentW = MARGEM.right - MARGEM.left
  const respostas = limparRespostas(dados.modelo.campos, dados.respostas)

  const fundo = () => doc.addImage(papel, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST')
  fundo()
  let y = MARGEM.top

  const garantir = (altura: number) => {
    if (y + altura > MARGEM.bottom) {
      doc.addPage()
      fundo()
      y = MARGEM.top
    }
  }

  // ---- Título ----
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.setTextColor(...AZUL)
  const titulo = doc.splitTextToSize(dados.modelo.titulo.toUpperCase(), contentW) as string[]
  for (const l of titulo) {
    doc.text(l, pageW / 2, y, { align: 'center' })
    y += 20
  }
  if (dados.modelo.subtitulo.trim()) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(100, 106, 120)
    for (const l of doc.splitTextToSize(dados.modelo.subtitulo, contentW) as string[]) {
      doc.text(l, pageW / 2, y, { align: 'center' })
      y += 12
    }
  }
  y += 10

  // ---- Campos ----
  for (const c of dados.modelo.campos) {
    if (c.tipo === 'secao') {
      garantir(40)
      y += 6
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.setTextColor(...AZUL)
      doc.text(c.rotulo, MARGEM.left, y)
      y += 5
      doc.setDrawColor(...AZUL)
      doc.setLineWidth(0.8)
      doc.line(MARGEM.left, y, MARGEM.right, y)
      y += 16
      continue
    }

    const v = respostas[c.id]
    if (c.tipo === 'tabela') {
      y = desenharTabela(doc, c, Array.isArray(v) ? v : [], y, fundo)
      continue
    }

    const texto = formatarValor(c.tipo === 'perfil' || c.tipo === 'selecao' || c.tipo === 'textoLongo' ? 'texto' : c.tipo, typeof v === 'string' ? v : '')
    if (c.tipo === 'textoLongo') {
      garantir(34)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...AZUL)
      doc.text(c.rotulo, MARGEM.left, y)
      y += 14
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...TEXTO)
      for (const l of doc.splitTextToSize(texto || '—', contentW) as string[]) {
        garantir(14)
        doc.text(l, MARGEM.left, y)
        y += 13
      }
      y += 8
      continue
    }

    // "Rótulo: valor" na mesma linha; o que sobra quebra para baixo.
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    const rotulo = `${c.rotulo}: `
    const larguraRotulo = doc.getTextWidth(rotulo)
    doc.setFont('helvetica', 'normal')
    const valor = texto || '—'
    const primeira = (doc.splitTextToSize(valor, Math.max(contentW - larguraRotulo, 40)) as string[])[0] ?? ''
    const resto = valor.slice(primeira.length).trim()
    const restoLinhas = resto ? (doc.splitTextToSize(resto, contentW) as string[]) : []
    garantir(16 + restoLinhas.length * 13)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...AZUL)
    doc.text(rotulo, MARGEM.left, y)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...TEXTO)
    doc.text(primeira, MARGEM.left + larguraRotulo, y)
    y += 15
    for (const l of restoLinhas) {
      doc.text(l, MARGEM.left, y)
      y += 13
    }
    y += 3
  }

  // ---- Local, data e assinaturas ----
  garantir(150)
  y += 18
  const d = dados.data ?? new Date()
  const dataExtenso = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...AZUL)
  const lbl = 'Local e data: '
  doc.text(lbl, MARGEM.left, y)
  const larguraLbl = doc.getTextWidth(lbl)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...TEXTO)
  doc.text(`${dados.local ?? 'Uberlândia, MG'} / ${dataExtenso}`, MARGEM.left + larguraLbl, y)

  y += 78 // espaço para o carimbo do assinador.iti.br
  const colW = (contentW - 30) / 2
  doc.setDrawColor(...TEXTO)
  doc.setLineWidth(0.6)
  doc.line(MARGEM.left, y, MARGEM.left + colW, y)
  doc.line(MARGEM.right - colW, y, MARGEM.right, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 106, 120)
  doc.text(dados.modelo.rotuloAssinatura1, MARGEM.left + colW / 2, y + 13, { align: 'center' })
  doc.text(dados.modelo.rotuloAssinatura2, MARGEM.right - colW / 2, y + 13, { align: 'center' })

  return new Uint8Array(doc.output('arraybuffer'))
}

function desenharTabela(
  doc: jsPDF,
  c: CampoRelatorio,
  linhas: LinhaTabela[],
  y: number,
  fundo: () => void,
): number {
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const colunas = c.colunas ?? []

  if (y + 70 > MARGEM.bottom) {
    doc.addPage()
    fundo()
    y = MARGEM.top
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...AZUL)
  doc.text(c.rotulo, MARGEM.left, y)
  y += 8

  const paginaInicial = doc.getNumberOfPages()
  autoTable(doc, {
    startY: y,
    margin: { top: MARGEM.top, left: MARGEM.left, right: pageW - MARGEM.right, bottom: pageH - MARGEM.bottom },
    tableWidth: MARGEM.right - MARGEM.left,
    head: [colunas.map((col) => col.rotulo)],
    body: (linhas.length ? linhas : [{}]).map((l) => colunas.map((col) => formatarValor(col.tipo, l[col.id]) || '—')),
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 6, lineColor: [203, 213, 225], lineWidth: 0.5, textColor: TEXTO, valign: 'middle' },
    headStyles: { fillColor: AZUL, textColor: [255, 255, 255], halign: 'center' },
    columnStyles: Object.fromEntries(
      colunas.map((col, i) => [i, { halign: col.tipo === 'texto' ? 'left' : 'center' } as const]),
    ),
    willDrawPage: (data) => {
      if (data.pageNumber > paginaInicial) fundo()
    },
  })
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18
}

/** Junta vários PDFs num só (na ordem dada). */
export async function juntarPdfs(pdfs: Uint8Array[]): Promise<Uint8Array> {
  const saida = await PDFDocument.create()
  for (const bytes of pdfs) {
    const origem = await PDFDocument.load(bytes)
    const paginas = await saida.copyPages(origem, origem.getPageIndices())
    paginas.forEach((p) => saida.addPage(p))
  }
  return saida.save()
}

/** ZIP com um PDF por pesquisador. */
export async function zipDePdfs(arquivos: { nome: string; bytes: Uint8Array }[]): Promise<Uint8Array> {
  const zip = new JSZip()
  const usados = new Set<string>()
  for (const a of arquivos) {
    let nome = a.nome
    for (let n = 2; usados.has(nome); n++) nome = a.nome.replace(/(\.pdf)$/i, ` (${n})$1`)
    usados.add(nome)
    zip.file(nome, a.bytes)
  }
  return zip.generateAsync({ type: 'uint8array' })
}

export { nomeArquivoRelatorio }
