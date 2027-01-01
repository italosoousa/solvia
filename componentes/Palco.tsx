'use client'

import { useEffect, useRef } from 'react'
import { criarCenaSolar, type CenaSolar } from '@/cena/cenaSolar'

interface Props {
  paineis: number
  /** Hora do dia, de 0 (nascer do sol) a 1 (pôr do sol). */
  hora: number
  /** Passo do simulador que está na tela: muda o ângulo da câmera. */
  pose: number
}

/** A casa em 3D. Recebe só dois números: quantos painéis mostrar e que horas são. */
export function Palco({ paineis, hora, pose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const cena = useRef<CenaSolar | null>(null)

  useEffect(() => {
    if (!canvas.current) return
    const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let criada: CenaSolar
    try {
      criada = criarCenaSolar(canvas.current, menosMovimento)
    } catch {
      // Sem WebGL (navegador antigo, aceleração desligada) a página segue inteira, com o céu e a grama de fundo
      canvas.current.dataset.semCena = 'sim'
      return
    }
    cena.current = criada
    return () => {
      criada.destruir()
      cena.current = null
    }
  }, [])

  useEffect(() => {
    cena.current?.definirPaineis(paineis)
  }, [paineis])

  useEffect(() => {
    cena.current?.definirHora(hora)
  }, [hora])

  useEffect(() => {
    cena.current?.definirPose(pose)
  }, [pose])

  return (
    <canvas
      ref={canvas}
      className="palco-canvas"
      role="img"
      aria-label={`Casa em 3D ${paineis === 0 ? 'sem painéis solares' : paineis === 1 ? 'com 1 painel solar' : `com ${paineis} painéis solares`} no telhado. Arraste para girar.`}
    />
  )
}
