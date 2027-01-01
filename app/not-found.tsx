import type { Metadata } from 'next'
import Link from 'next/link'
import { Marca } from '@/componentes/Marca'
import { EMPRESA } from '@/lib/empresa'

export const metadata: Metadata = { title: `Página não encontrada — ${EMPRESA.nome}` }

export default function NaoEncontrada() {
  return (
    <main className="perdida">
      <p className="marca">
        <Marca />
        {EMPRESA.nome}
      </p>
      <h1>Esta página não existe</h1>
      <p>O endereço pode ter mudado ou sido digitado errado. O simulador continua no mesmo lugar.</p>
      <Link className="botao" href="/">
        Ir para o simulador
      </Link>
    </main>
  )
}
