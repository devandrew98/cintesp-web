/**
 * Conta quantas linhas um texto ocupa no PDF do relatório (Helvetica 10 pt,
 * largura útil da página = MARGEM.right - MARGEM.left de consignadoPdf.ts),
 * para aplicar o "máximo de linhas" dos campos de texto longo.
 */
const LARGURA_PDF = 496
const FONTE_PX = 10

let ctx: CanvasRenderingContext2D | null | undefined

function medidor(): ((t: string) => number) | null {
  if (ctx === undefined) {
    ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
    if (ctx) ctx.font = `${FONTE_PX}px Helvetica, Arial, sans-serif`
  }
  const c = ctx
  return c ? (t) => c.measureText(t).width : null
}

export function contarLinhas(texto: string): number {
  const largura = medidor() ?? ((t: string) => t.length * 5) // sem canvas (testes): ~5 pt por caractere
  let total = 0
  for (const paragrafo of texto.split('\n')) {
    if (!paragrafo.trim()) {
      total += 1
      continue
    }
    let linha = ''
    let linhas = 1
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = linha ? `${linha} ${palavra}` : palavra
      if (largura(tentativa) <= LARGURA_PDF) {
        linha = tentativa
      } else if (!linha) {
        // palavra maior que a linha: quebra por caracteres
        let resto = palavra
        while (largura(resto) > LARGURA_PDF) {
          let n = resto.length
          while (n > 1 && largura(resto.slice(0, n)) > LARGURA_PDF) n--
          resto = resto.slice(n)
          linhas++
        }
        linha = resto
      } else {
        linhas++
        linha = palavra
      }
    }
    total += linhas
  }
  return total
}
