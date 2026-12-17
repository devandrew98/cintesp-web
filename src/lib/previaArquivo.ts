/** Imagem pequena (JPEG) da 1ª página de um PDF, ou de uma imagem, para servir de capa. */
export async function gerarPrevia(arquivo: Blob, largura = 640): Promise<Blob> {
  const canvas = document.createElement('canvas')
  const pintarFundo = () => {
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    return ctx
  }

  if (arquivo.type.startsWith('image/')) {
    const img = await createImageBitmap(arquivo)
    const escala = Math.min(1, largura / img.width)
    canvas.width = Math.round(img.width * escala)
    canvas.height = Math.round(img.height * escala)
    pintarFundo().drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
  } else {
    // Import dinâmico: o leitor de PDF só é baixado quando precisa.
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) })
    try {
      const doc = await tarefa.promise
      const page = await doc.getPage(1)
      const viewport = page.getViewport({ scale: largura / page.getViewport({ scale: 1 }).width })
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      pintarFundo()
      await page.render({ canvas, viewport }).promise
    } finally {
      await tarefa.destroy()
    }
  }

  return new Promise((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error('Não foi possível gerar a prévia.'))), 'image/jpeg', 0.8),
  )
}
