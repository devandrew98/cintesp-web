import { baixarArquivo } from '@/lib/assinaturaPdf'
import { gerarPdfRelatorio, zipDePdfs } from '@/lib/relatorioPdf'
import { nomeArquivoRelatorio, type ModeloRelatorio } from '@/lib/relatorios'
import type { EnvioRelatorio } from '@/data/relatorios'

export function pdfDoEnvio(modelo: ModeloRelatorio, envio: EnvioRelatorio) {
  return gerarPdfRelatorio({
    modelo,
    respostas: envio.respostas,
    data: envio.enviadoEm ? new Date(envio.enviadoEm) : new Date(),
  })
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
