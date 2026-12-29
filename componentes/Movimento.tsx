'use client'

import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef } from 'react'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/** Movimento das seções abaixo do simulador: blocos que surgem, números que contam e fotos que deslizam com a rolagem. */
export function Movimento({ children }: { children: React.ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.set('[data-revela]', { autoAlpha: 0, y: 28 })
        ScrollTrigger.batch('[data-revela]', {
          start: 'top 90%',
          once: true,
          onEnter: (blocos) =>
            gsap.to(blocos, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07, overwrite: true }),
        })

        gsap.utils.toArray<HTMLElement>('[data-conta]').forEach((numero) => {
          const fim = Number(numero.dataset.conta)
          const casas = Number(numero.dataset.casas ?? 0)
          const escrever = (valor: number) => {
            numero.textContent = valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
          }
          const contador = { valor: 0 }
          escrever(0)
          gsap.to(contador, {
            valor: fim,
            duration: 1.6,
            ease: 'power2.out',
            onUpdate: () => escrever(contador.valor),
            scrollTrigger: { trigger: numero, start: 'top 92%', once: true },
          })
        })

        gsap.utils.toArray<HTMLElement>('[data-paralaxe]').forEach((imagem) => {
          gsap.fromTo(
            imagem,
            { yPercent: -7 },
            { yPercent: 7, ease: 'none', scrollTrigger: { trigger: imagem.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
          )
        })
      })
    },
    { scope: raiz },
  )

  return <div ref={raiz}>{children}</div>
}
