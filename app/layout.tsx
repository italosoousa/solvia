import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import { EMPRESA } from '@/lib/empresa'
import './globals.css'

// Uma família só: os títulos usam a mesma letra, mais larga e mais pesada
const fonte = Archivo({ variable: '--fonte', subsets: ['latin'], axes: ['wdth'] })

export const metadata: Metadata = {
  title: `${EMPRESA.nome} — simule sua energia solar em ${EMPRESA.cidade}`,
  description:
    'Informe o valor da sua conta de luz e veja quantos painéis solares a sua casa precisa, quanto você economiza por mês e em quanto tempo o sistema se paga.',
}

export const viewport: Viewport = { themeColor: '#1a1040' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={fonte.variable}>
      <body>{children}</body>
    </html>
  )
}
