'use client'

import { useEffect, useRef, useState } from 'react'
import { EMPRESA } from '@/lib/empresa'
import { Marca } from './Marca'

const LINKS = [
  { id: 'projetos', nome: 'Projetos' },
  { id: 'como-funciona', nome: 'Como funciona' },
  { id: 'creditos', nome: 'Créditos de energia' },
  { id: 'equipamentos', nome: 'Equipamentos' },
  { id: 'duvidas', nome: 'Dúvidas' },
]

/** Cabeçalho flutuante: marca a seção que está na tela e, no celular, abre o menu num painel. */
export function Cabecalho() {
  const cabecalho = useRef<HTMLElement>(null)
  const [aberto, setAberto] = useState(false)
  const [atual, setAtual] = useState('')

  useEffect(() => {
    // Vale a seção que cruza uma faixa estreita um pouco acima do meio da tela
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) setAtual(entrada.target.id)
          else setAtual((anterior) => (anterior === entrada.target.id ? '' : anterior))
        }
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )
    for (const { id } of LINKS) {
      const secao = document.getElementById(id)
      if (secao) observador.observe(secao)
    }
    return () => observador.disconnect()
  }, [])

  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAberto(false)
    }
    // Tocar fora do cabeçalho também fecha o menu
    const aoTocarFora = (evento: PointerEvent) => {
      if (!cabecalho.current?.contains(evento.target as Node)) setAberto(false)
    }
    window.addEventListener('keydown', aoTeclar)
    window.addEventListener('pointerdown', aoTocarFora)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      window.removeEventListener('pointerdown', aoTocarFora)
    }
  }, [aberto])

  return (
    <header ref={cabecalho} className={`cabecalho${aberto ? ' cabecalho-aberto' : ''}`}>
      <a className="marca" href="#simular" aria-label={`${EMPRESA.nome}, início`} onClick={() => setAberto(false)}>
        <Marca />
        {EMPRESA.nome}
      </a>
      <nav id="menu" aria-label="Seções">
        {LINKS.map((link) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            aria-current={atual === link.id ? 'true' : undefined}
            onClick={() => setAberto(false)}
          >
            {link.nome}
          </a>
        ))}
      </nav>
      <a className="botao botao-pequeno" href="#orcamento" onClick={() => setAberto(false)}>
        Pedir orçamento
      </a>
      <button
        type="button"
        className="menu-botao"
        aria-expanded={aberto}
        aria-controls="menu"
        aria-label={aberto ? 'Fechar o menu' : 'Abrir o menu'}
        onClick={() => setAberto((valor) => !valor)}
      >
        <span />
        <span />
      </button>
    </header>
  )
}
