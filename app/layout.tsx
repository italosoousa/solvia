import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import { EMPRESA } from '@/lib/empresa'
import './globals.css'

// Uma família só: os títulos usam a mesma letra, mais larga e mais pesada
const fonte = Archivo({ variable: '--fonte', subsets: ['latin'], axes: ['wdth'] })

const titulo = `${EMPRESA.nome} — simule sua energia solar em ${EMPRESA.cidade}`
const descricao =
  'Informe o valor da sua conta de luz e veja quantos painéis solares a sua casa precisa, quanto você economiza por mês e em quanto tempo o sistema se paga.'

export const metadata: Metadata = {
  // Endereço público do site, já com a subpasta: é dele que sai o caminho completo da imagem de compartilhamento
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: titulo,
  description: descricao,
  openGraph: {
    type: 'website',
    url: './',
    locale: 'pt_BR',
    siteName: EMPRESA.nome,
    title: titulo,
    description: descricao,
    images: [{ url: 'compartilhar.jpg', width: 1200, height: 630, alt: `Simulador de energia solar da ${EMPRESA.nome}: uma casa em 3D com painéis no telhado` }],
  },
  twitter: { card: 'summary_large_image', title: titulo, description: descricao, images: ['compartilhar.jpg'] },
}

export const viewport: Viewport = { themeColor: '#1a1040' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={fonte.variable}>
      <body>{children}</body>
    </html>
  )
}
