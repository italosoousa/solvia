import type { NextConfig } from 'next'

// O site é exportado como arquivos estáticos, para caber em qualquer hospedagem gratuita.
// BASE_PATH só é usado quando ele fica numa subpasta (GitHub Pages).
const nextConfig: NextConfig = {
  output: 'export',
  basePath: process.env.BASE_PATH || undefined,
  // O mesmo prefixo, à mão para o que o código busca por conta própria (os modelos 3D da cena)
  env: { NEXT_PUBLIC_BASE_PATH: process.env.BASE_PATH || '' },
  images: { unoptimized: true },
}

export default nextConfig
