'use client'

import { useEffect, useRef } from 'react'
import { preload } from 'react-dom'
import { criarCenaSolar, ENDERECO_DOS_MODELOS, type CenaSolar } from '@/cena/cenaSolar'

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

  // O arquivo da casa começa a baixar junto com a página, sem esperar o JavaScript chegar e rodar.
  // Prioridade baixa: numa rede fraca ele não passa na frente do código que faz o simulador funcionar.
  preload(ENDERECO_DOS_MODELOS, { as: 'fetch', crossOrigin: 'anonymous', fetchPriority: 'low' })

  useEffect(() => {
    if (!canvas.current) return
    const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let criada: CenaSolar
    try {
      criada = criarCenaSolar(canvas.current, menosMovimento)
    } catch {
      // Sem WebGL (navegador antigo, aceleração desligada) a página segue inteira, com o céu e a grama de fundo
      // Sem casa para descrever nem para girar, o fundo é só enfeite: sai da leitura de tela
      // (o React só reescreve o aria-label, que deixa de valer num elemento escondido)
      canvas.current.dataset.semCena = 'sim'
      canvas.current.removeAttribute('role')
      canvas.current.setAttribute('aria-hidden', 'true')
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
