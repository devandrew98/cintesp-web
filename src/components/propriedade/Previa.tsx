import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { urlsAnexos } from '@/data/propriedade'
import type { Anexo } from '@/lib/propriedade'
import { gerarPrevia } from '@/lib/previaArquivo'

/**
 * Prévia de um anexo que ainda não tem capa gravada (anexado antes desta função):
 * baixa o arquivo só quando o cartão aparece na tela e desenha a 1ª página.
 */
export function PreviaArquivo({ anexo, className, vazio }: { anexo: Anexo; className: string; vazio: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    if (!ref.current || visivel) return
    const obs = new IntersectionObserver(([e]) => e.isIntersecting && setVisivel(true), { rootMargin: '200px' })
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [visivel])

  const { data } = useQuery({
    queryKey: ['propriedade-previa', anexo.caminho],
    enabled: visivel && (anexo.mime === 'application/pdf' || anexo.mime.startsWith('image/')),
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const url = (await urlsAnexos([anexo.caminho])).get(anexo.caminho)
      if (!url) throw new Error('Arquivo não encontrado.')
      const previa = await gerarPrevia(await (await fetch(url)).blob())
      return URL.createObjectURL(previa)
    },
  })

  return <span ref={ref}>{data ? <img src={data} alt="" className={className} /> : vazio}</span>
}
