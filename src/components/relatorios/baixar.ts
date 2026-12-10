import { baixarArquivo } from '@/lib/assinaturaPdf'
import { gerarPdfRelatorio, gerarPdfRelatorioComPosicoes, zipDePdfs } from '@/lib/relatorioPdf'
import { caminhosDeFotos, limparRespostas, nomeArquivoRelatorio, type ModeloRelatorio } from '@/lib/relatorios'
import { baixarFotoRelatorio, type EnvioRelatorio } from '@/data/relatorios'
import { miniaturaJpeg, type ImagemRelatorio } from '@/lib/imagem'

/** Baixa as fotos usadas nas respostas e as reduz para entrar no PDF. */
async function carregarFotosDoEnvio(modelo: ModeloRelatorio, envio: EnvioRelatorio): Promise<Map<string, ImagemRelatorio>> {
  const caminhos = [...new Set(caminhosDeFotos(modelo.campos, limparRespostas(modelo.campos, envio.respostas)))]
  const mapa = new Map<string, ImagemRelatorio>()
  await Promise.all(
    caminhos.map(async (c) => {
      const blob = await baixarFotoRelatorio(c)
      const img = blob ? await miniaturaJpeg(blob) : null
      if (img) mapa.set(c, img)
    }),
  )
  return mapa
}

async function dadosDoEnvio(modelo: ModeloRelatorio, envio: EnvioRelatorio) {
  return {
    modelo,
    respostas: envio.respostas,
    data: envio.enviadoEm ? new Date(envio.enviadoEm) : new Date(),
    fotos: await carregarFotosDoEnvio(modelo, envio),
  }
}

export async function pdfDoEnvio(modelo: ModeloRelatorio, envio: EnvioRelatorio) {
  return gerarPdfRelatorio(await dadosDoEnvio(modelo, envio))
}

/** PDF + onde ficam as linhas de assinatura (para a assinatura do CINTESP). */
export async function pdfDoEnvioComPosicoes(modelo: ModeloRelatorio, envio: EnvioRelatorio) {
  return gerarPdfRelatorioComPosicoes(await dadosDoEnvio(modelo, envio))
}

export async function baixarRelatorio(modelo: ModeloRelatorio, envio: EnvioRelatorio) {
  const bytes = await pdfDoEnvio(modelo, envio)
  baixarArquivo(bytes, nomeArquivoRelatorio(modelo.titulo, envio.pesquisadorNome ?? 'pesquisador'))
}

/** ZIP com o PDF de cada pesquisador que já enviou. */
export async function baixarTodosRelatorios(modelo: ModeloRelatorio, envios: EnvioRelatorio[]) {
  const enviados = envios.filter((e) => e.status === 'enviado')
  const arquivos = []
  for (const e of enviados) {
    arquivos.push({ nome: nomeArquivoRelatorio(modelo.titulo, e.pesquisadorNome ?? 'pesquisador'), bytes: await pdfDoEnvio(modelo, e) })
  }
  const zip = await zipDePdfs(arquivos)
  baixarArquivo(zip, `${modelo.titulo} - todos.zip`, 'application/zip')
}
