# Solvia — simulador de energia solar

Site de demonstração para instaladoras de energia solar. A pessoa informa a conta de luz e vê, numa casa em 3D,
quantos painéis precisa, quanto economiza e em quanto tempo o sistema se paga. No fim, pede o orçamento pelo WhatsApp
com a simulação já escrita.

- `lib/empresa.ts`: nome, contato e premissas do cálculo. É o arquivo que muda de uma instaladora para outra.
- `lib/locais.ts`: horas de sol e tarifa média por estado (valores aproximados).
- `lib/calculo.ts`: o cálculo, com testes em `lib/calculo.test.ts`.
- `lib/conteudo.ts`: projetos, etapas, equipamentos, depoimentos, dúvidas e as fotos (Unsplash, ilustrativas).
- `cena/cenaSolar.ts`: a casa, o terreno, a rua, os vizinhos, os painéis e o sol em Three.js.
- `componentes/Simulador.tsx`: a ficha, os resultados e a ligação entre rolagem, hora do dia e ângulo da câmera.
- `app/globals.css`: as cores e a letra da marca ficam nas variáveis do começo do arquivo.

```bash
pnpm dev      # desenvolvimento
pnpm test     # testes do cálculo
pnpm build    # gera o site estático na pasta out/
```

Para publicar numa subpasta (GitHub Pages), o build recebe `BASE_PATH=/solvia` e `SITE_URL` com o endereço público
completo, usado nos metadados de compartilhamento (`public/compartilhar.jpg` é a imagem que aparece no WhatsApp e nas
redes). Veja `.github/workflows/publicar.yml`.

Empresa, contatos e números são fictícios. Os resultados são estimativas, não um orçamento.
