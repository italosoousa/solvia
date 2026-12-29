import type { NextConfig } from 'next'

// O site é exportado como arquivos estáticos, para caber em qualquer hospedagem gratuita.
// BASE_PATH só é usado quando ele fica numa subpasta (GitHub Pages).
const nextConfig: NextConfig = {
  output: 'export',
  basePath: process.env.BASE_PATH || undefined,
  images: { unoptimized: true },
}

export default nextConfig
