import { useRef, useState } from 'react'
import { ExternalLink, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export const ITI_URL = 'https://assinador.iti.br/assinatura/index.xhtml'
export const ITI_VALIDAR_URL = 'https://validar.iti.gov.br'
const MAX_MB = 15

/** Passo a passo da assinatura com certificado gov.br no assinador do ITI (feita fora do app). */
export function PassosAssinaturaIti({ quem }: { quem: 'pesquisador' | 'admin' }) {
  return (
    <div className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-500/10 dark:text-sky-200">
      <p className="mb-1.5 font-semibold">Assinatura digital gov.br (opcional)</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Baixe o PDF do relatório{quem === 'admin' ? ' já assinado pelo pesquisador' : ''}.</li>
        <li>
          Abra o{' '}
          <a href={ITI_URL} target="_blank" rel="noreferrer" className="font-medium underline">
            assinador.iti.br
          </a>
          , escolha o PDF e entre com sua conta gov.br para assinar.
        </li>
        <li>Baixe o PDF assinado e envie-o aqui.</li>
      </ol>
      <p className="mt-1.5 text-xs opacity-80">
        {quem === 'admin'
          ? 'Assine por cima do PDF do pesquisador: o assinador acrescenta a sua assinatura sem apagar a dele. '
          : ''}
        A conferência fica em{' '}
        <a href={ITI_VALIDAR_URL} target="_blank" rel="noreferrer" className="underline">
          validar.iti.gov.br
        </a>
        .
      </p>
    </div>
  )
}

export function BotaoAbrirIti() {
  return (
    <a href={ITI_URL} target="_blank" rel="noreferrer">
      <Button type="button" variant="secondary" icon={ExternalLink}>
        Abrir assinador.iti.br
      </Button>
    </a>
  )
}

/** Escolhe um PDF no computador e entrega os bytes. */
export function BotaoEnviarPdf({
  rotulo,
  ocupado,
  onArquivo,
  onErro,
}: {
  rotulo: string
  ocupado?: boolean
  onArquivo: (bytes: Uint8Array) => void
  onErro: (msg: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [lendo, setLendo] = useState(false)
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) return onErro('Envie um arquivo PDF.')
          if (f.size > MAX_MB * 1024 * 1024) return onErro(`O PDF deve ter no máximo ${MAX_MB} MB.`)
          setLendo(true)
          try {
            onArquivo(new Uint8Array(await f.arrayBuffer()))
          } finally {
            setLendo(false)
          }
        }}
      />
      <Button type="button" variant="secondary" icon={Upload} disabled={ocupado || lendo} onClick={() => ref.current?.click()}>
        {rotulo}
      </Button>
    </>
  )
}
