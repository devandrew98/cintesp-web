import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import JSZip from 'jszip'
import { PDFDocument } from 'pdf-lib'
import { carregarPapelTimbrado, MARGEM } from '@/lib/consignadoPdf'
import { LARGURA_ASSINATURA_PADRAO, type PosicaoAssinatura } from '@/lib/assinaturaPdf'
import type { ImagemRelatorio } from '@/lib/imagem'
import {
  formatarValor,
  limparRespostas,
  listarFotos,
  nomeArquivoRelatorio,
  type CampoRelatorio,
  type LinhaTabela,
  type ModeloRelatorio,
  type Respostas,
} from '@/lib/relatorios'

/**
 * PDF do relatório preenchido, no papel timbrado do CINTESP.Br (mesmo fundo do
 * termo de empréstimo). Termina com "Local e data" e as linhas de assinatura —
 * deixando espaço em branco acima delas para o carimbo da assinatura do CINTESP.
 */

const AZUL: [number, number, number] = [0, 31, 62]
const TEXTO: [number, number, number] = [30, 41, 59]

export interface DadosPdfRelatorio {
  modelo: Pick<ModeloRelatorio, 'titulo' | 'subtitulo' | 'campos' | 'rotuloAssinatura1' | 'rotuloAssinatura2'>
  respostas: Respostas
  /** Data do envio (ou de hoje, se ainda não enviou). */
  data?: Date
  local?: string
  /** Fotos já baixadas e reduzidas, por caminho (ver `pdfDoEnvio`). */
  fotos?: Map<string, ImagemRelatorio>
}

/** Desenha a imagem dentro do retângulo, sem cortar nem deformar (centralizada). */
function desenharFoto(doc: jsPDF, img: ImagemRelatorio, x: number, y: number, w: number, h: number) {
  const e = Math.min(w / img.largura, h / img.altura)
  const iw = img.largura * e
  const ih = img.altura * e
  doc.addImage(img.bytes, 'JPEG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST')
}

/** Onde ficam as duas linhas de assinatura no PDF (frações da página; `base` = a assinatura "senta" na linha). */
export interface PosicoesAssinaturaRelatorio {
  esquerda: PosicaoAssinatura
  direita: PosicaoAssinatura
}

export async function gerarPdfRelatorio(dados: DadosPdfRelatorio): Promise<Uint8Array> {
  return (await gerarPdfRelatorioComPosicoes(dados)).bytes
}

export async function gerarPdfRelatorioComPosicoes(
  dados: DadosPdfRelatorio,
): Promise<{ bytes: Uint8Array; posicoes: PosicoesAssinaturaRelatorio }> {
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
      y = desenharTabela(doc, c, Array.isArray(v) ? v : [], y, fundo, dados.fotos)
      continue
    }

    if (c.tipo === 'fotos') {
      const imgs = listarFotos(typeof v === 'string' ? v : '')
        .map((p) => dados.fotos?.get(p))
        .filter((x): x is ImagemRelatorio => Boolean(x))
      garantir(34)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...AZUL)
      doc.text(imgs.length ? c.rotulo : `${c.rotulo}: —`, MARGEM.left, y)
      y += 8
      const gap = 8
      const bw = (contentW - gap * 2) / 3
      const bh = bw * 0.75
      for (let i = 0; i < imgs.length; i += 3) {
        garantir(bh + gap)
        for (let j = 0; j < 3 && i + j < imgs.length; j++) desenharFoto(doc, imgs[i + j], MARGEM.left + j * (bw + gap), y, bw, bh)
        y += bh + gap
      }
      y += imgs.length ? 4 : 8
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

  y += 78 // espaço para o carimbo da assinatura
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

  // Posição das assinaturas: centralizadas em cada coluna, assentadas sobre a linha.
  const pagina = doc.getNumberOfPages()
  const larguraAss = LARGURA_ASSINATURA_PADRAO * pageW
  const sobra = (colW - larguraAss) / 2
  const posicoes: PosicoesAssinaturaRelatorio = {
    esquerda: { pagina, x: (MARGEM.left + sobra) / pageW, y: (y - 3) / pageH, largura: LARGURA_ASSINATURA_PADRAO, base: true },
    direita: { pagina, x: (MARGEM.right - colW + sobra) / pageW, y: (y - 3) / pageH, largura: LARGURA_ASSINATURA_PADRAO, base: true },
  }

  return { bytes: new Uint8Array(doc.output('arraybuffer')), posicoes }
}

function desenharTabela(
  doc: jsPDF,
  c: CampoRelatorio,
  linhas: LinhaTabela[],
  y: number,
  fundo: () => void,
  fotos?: Map<string, ImagemRelatorio>,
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

  // Colunas de foto: largura fixa; cada linha cresce para caber as miniaturas (2 por linha dentro da célula).
  const PAD = 6
  const GAP = 4
  const colsFoto = colunas.map((col, i) => (col.tipo === 'fotos' ? i : -1)).filter((i) => i >= 0)
  const larguraFoto = colsFoto.length ? Math.min(140, Math.floor(((MARGEM.right - MARGEM.left) * 0.55) / colsFoto.length)) : 0
  const miniW = (larguraFoto - PAD * 2 - GAP) / 2
  const miniH = miniW * 0.75
  const imagensDa = (l: LinhaTabela | undefined, colIdx: number) =>
    listarFotos(l?.[colunas[colIdx].id])
      .map((p) => fotos?.get(p))
      .filter((x): x is ImagemRelatorio => Boolean(x))
  const alturaFotos = (n: number) => (n ? Math.ceil(n / 2) * miniH + (Math.ceil(n / 2) - 1) * GAP + PAD * 2 : 0)
  const linhasTabela = linhas.length ? linhas : [{}]

  const paginaInicial = doc.getNumberOfPages()
  autoTable(doc, {
    startY: y,
    margin: { top: MARGEM.top, left: MARGEM.left, right: pageW - MARGEM.right, bottom: pageH - MARGEM.bottom },
    tableWidth: MARGEM.right - MARGEM.left,
    head: [colunas.map((col) => col.rotulo)],
    body: linhasTabela.map((l) =>
      colunas.map((col, i) => {
        if (col.tipo !== 'fotos') return formatarValor(col.tipo, l[col.id]) || '—'
        const n = imagensDa(l, i).length
        return n ? { content: '', styles: { minCellHeight: alturaFotos(n) } } : '—'
      }),
    ),
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 6, lineColor: [203, 213, 225], lineWidth: 0.5, textColor: TEXTO, valign: 'middle' },
    headStyles: { fillColor: AZUL, textColor: [255, 255, 255], halign: 'center' },
    columnStyles: Object.fromEntries(
      colunas.map((col, i) =>
        col.tipo === 'fotos'
          ? [i, { cellWidth: larguraFoto, halign: 'center' } as const]
          : [i, { halign: col.tipo === 'texto' ? 'left' : 'center' } as const],
      ),
    ),
    didDrawCell: (data) => {
      if (data.section !== 'body' || !colsFoto.includes(data.column.index)) return
      imagensDa(linhasTabela[data.row.index], data.column.index).forEach((img, k) => {
        const x = data.cell.x + PAD + (k % 2) * (miniW + GAP)
        const yy = data.cell.y + PAD + Math.floor(k / 2) * (miniH + GAP)
        desenharFoto(doc, img, x, yy, miniW, miniH)
      })
    },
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
