/* Textos e fotos das seções da página. As fotos vêm do Unsplash (uso livre) e são ilustrativas:
   não são obras da empresa fictícia. Para uma instaladora de verdade, troque pelas fotos dela. */

export const foto = (id: string, largura: number, proporcao?: Proporcao) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${largura}${proporcao ? `&ar=${proporcao[0]}:${proporcao[1]}` : ''}&q=75`

/** Largura por altura: o recorte pedido ao Unsplash, perto do formato em que a foto aparece na página. */
export type Proporcao = readonly [number, number]

/** Atributos de uma foto que o navegador escolhe pela largura da tela: várias larguras do mesmo recorte,
    o tamanho em que ela aparece (sizes) e a proporção, para o espaço ficar reservado antes de carregar. */
export function fontes(id: string, proporcao: Proporcao, larguras: readonly number[], sizes: string) {
  const maior = larguras[larguras.length - 1]
  return {
    // Navegador sem srcset fica com uma largura do meio
    src: foto(id, larguras[Math.floor(larguras.length / 2)], proporcao),
    srcSet: larguras.map((largura) => `${foto(id, largura, proporcao)} ${largura}w`).join(', '),
    sizes,
    width: maior,
    height: Math.round((maior * proporcao[1]) / proporcao[0]),
  }
}

const LARGURAS = [480, 720, 960, 1280] as const
const LARGURAS_DE_FAIXA = [640, 960, 1280, 1600, 2000] as const
/* As fotos cobrem a moldura (object-fit: cover): no celular a moldura é alta, e a largura que conta é a da
   foto depois de esticada até a altura dela. Por isso o valor em px, e não a largura do cartão. */
const TAMANHO_DE_CARTAO = '(max-width: 600px) 620px, (max-width: 1100px) 46vw, max(410px, 29vw)'

/* Os números de cada projeto são os que o simulador dá para a conta e a ligação informadas, no estado da empresa.
   lib/conteudo.test.ts confere: se mudar uma premissa ou um caso, o teste aponta o que ficou para trás. */
export const PROJETOS = [
  {
    foto: 'photo-1780445392694-c95056ed12e2',
    autor: 'smartins20',
    alt: 'Painéis solares sobre um telhado de telha de barro, num bairro residencial',
    proporcao: [1, 1],
    larguras: LARGURAS,
    tamanho: '(max-width: 600px) 470px, (max-width: 1100px) 92vw, max(630px, 36vw)',
    local: 'Casa no Lago Norte',
    conta: 880,
    ligacao: 'bi',
    paineis: 14,
    potencia: '7,70 kWp',
    economia: 'R$ 769 por mês',
  },
  {
    foto: 'photo-1655300256335-beef51a914fe',
    autor: 'wattalot',
    alt: 'Casa de dois andares com painéis solares no telhado',
    proporcao: [4, 3],
    larguras: LARGURAS,
    tamanho: TAMANHO_DE_CARTAO,
    local: 'Sobrado em Águas Claras',
    conta: 600,
    ligacao: 'bi',
    paineis: 10,
    potencia: '5,50 kWp',
    economia: 'R$ 512 por mês',
  },
  {
    foto: 'photo-1780445392792-556e5609c5ab',
    autor: 'smartins20',
    alt: 'Fileira de painéis solares instalada em um telhado de telha',
    proporcao: [4, 3],
    larguras: LARGURAS,
    tamanho: TAMANHO_DE_CARTAO,
    local: 'Casa no Guará',
    conta: 500,
    ligacao: 'bi',
    paineis: 8,
    potencia: '4,40 kWp',
    economia: 'R$ 420 por mês',
  },
  {
    foto: 'photo-1730807908064-c087959dd52c',
    autor: 'uitbundig',
    alt: 'Casa com o telhado quase todo coberto de painéis solares',
    proporcao: [3, 2],
    larguras: LARGURAS_DE_FAIXA,
    tamanho: '(max-width: 600px) 700px, (max-width: 1100px) 46vw, 57vw',
    local: 'Casa no Park Way',
    conta: 1400,
    ligacao: 'tri',
    paineis: 22,
    potencia: '12,10 kWp',
    economia: 'R$ 1.207 por mês',
  },
] as const

export const FOTO_DA_EQUIPE = {
  foto: 'photo-1660330589505-9a433a742a7b',
  autor: 'razesolar',
  alt: 'Dois instaladores fixando painéis solares em um telhado',
  // A proporção da foto original: um recorte mais alto do que a moldura do celular (4:3) esticaria a moldura
  proporcao: [16, 9],
  larguras: LARGURAS_DE_FAIXA,
  // Na tela larga a moldura é mais alta do que larga (4:5): a foto é esticada até a altura e passa da largura dela
  tamanho: '(max-width: 900px) 92vw, 90vw',
} as const

export const FOTO_DA_CHAMADA = {
  foto: 'photo-1624397640148-949b1732bb0a',
  autor: 'wmmead',
  alt: '',
  proporcao: [4, 3],
  larguras: LARGURAS_DE_FAIXA,
  tamanho: '(max-width: 600px) 180vw, 100vw',
} as const

export const ETAPAS = [
  {
    titulo: 'Visita técnica',
    prazo: 'em até 3 dias',
    texto: 'Um engenheiro mede o telhado, confere o quadro de energia e a sombra das árvores e dos vizinhos.',
  },
  {
    titulo: 'Projeto e contrato',
    prazo: '1 semana',
    texto: 'Você recebe o desenho dos painéis no seu telhado, a geração esperada mês a mês e o preço fechado.',
  },
  {
    titulo: 'Instalação',
    prazo: '1 a 2 dias',
    texto: 'A equipe fixa os painéis, passa os cabos e instala o inversor. A casa fica sem luz por menos de uma hora.',
  },
  {
    titulo: 'Ligação na rede',
    prazo: 'até 30 dias',
    texto: 'A distribuidora aprova o projeto e troca o medidor. A partir daí, o que você gera vira crédito na conta.',
  },
] as const

export const EQUIPAMENTOS = [
  {
    nome: 'Painéis de 550 W',
    texto: 'Células de silício monocristalino, com garantia de geração de 25 anos.',
  },
  {
    nome: 'Inversor',
    texto: 'Transforma a energia dos painéis na energia das tomadas e desliga sozinho se a rede cair.',
  },
  {
    nome: 'Estrutura de alumínio',
    texto: 'Fixada nos caibros, sem furar telha. Calculada para o vento da região.',
  },
  {
    nome: 'Aplicativo de monitoramento',
    texto: 'Mostra no celular quanto a casa gerou hoje, no mês e desde a instalação.',
  },
] as const

/* Cada depoimento é de um dos projetos acima (mesmo bairro, mesmo sistema), e os valores citados saem da mesma conta. */
export const DEPOIMENTOS = [
  {
    texto:
      'A conta era de 880 reais e hoje fica perto de 110. O que mais gostei foi ver o projeto do meu telhado antes de assinar qualquer coisa.',
    nome: 'Renata M.',
    onde: 'Lago Norte',
    sistema: '14 painéis',
  },
  {
    texto:
      'Instalaram em um dia e meio e deixaram tudo limpo. A parte da distribuidora, que eu achava que ia ser a dor de cabeça, eles resolveram sozinhos.',
    nome: 'Paulo e Cida',
    onde: 'Guará',
    sistema: '8 painéis',
  },
  {
    texto:
      'Financiei em 60 vezes. A parcela ficou perto do que eu economizo na conta, então no bolso quase não mudou, e depois o sistema é meu.',
    nome: 'Thiago A.',
    onde: 'Águas Claras',
    sistema: '10 painéis',
  },
] as const

export const DUVIDAS = [
  {
    pergunta: 'Vou zerar a conta de luz?',
    resposta:
      'Não. A distribuidora sempre cobra um consumo mínimo (30, 50 ou 100 kWh, conforme a ligação) e a iluminação pública. O simulador já desconta isso: por isso mostra uma conta nova, e não zero.',
  },
  {
    pergunta: 'E quando chove ou fica nublado?',
    resposta:
      'Os painéis geram menos, mas geram. O cálculo usa a média do ano inteiro, com dias de chuva incluídos. Nos meses de mais sol você acumula créditos, que valem por 60 meses.',
  },
  {
    pergunta: 'Preciso de bateria?',
    resposta:
      'Não. A energia que sobra durante o dia vai para a rede da distribuidora e volta à noite como crédito. Bateria só faz sentido para quem precisa de energia quando a rede cai.',
  },
  {
    pergunta: 'Meu telhado aguenta?',
    resposta:
      'Cada painel pesa cerca de 28 kg, menos do que uma pessoa andando no telhado. Na visita técnica o engenheiro confere a estrutura e, se precisar de reforço, isso entra no orçamento antes de você assinar.',
  },
  {
    pergunta: 'Quanto tempo o sistema dura?',
    resposta:
      'Os painéis têm garantia de geração de 25 anos e perdem menos de 1% de rendimento por ano. O inversor costuma ser trocado uma vez nesse período, entre 10 e 15 anos.',
  },
  {
    pergunta: 'Precisa de manutenção?',
    resposta:
      'Pouca. Uma lavagem com água por ano costuma bastar, e a chuva faz parte do trabalho. Se a geração cair, o aplicativo avisa e a equipe confere.',
  },
] as const

export const REQUISITOS = [
  {
    titulo: 'Conta acima de R$ 250',
    texto: 'Abaixo disso o sistema fica pequeno: cada painel sai mais caro e o investimento demora mais para se pagar.',
  },
  {
    titulo: 'Telhado com sol na maior parte do dia',
    texto: 'Árvore ou prédio que faz sombra entre 9h e 15h reduz a geração. A visita técnica mede isso.',
  },
  {
    titulo: 'Casa própria ou autorização do dono',
    texto: 'O sistema fica no imóvel. Em casa alugada, o contrato precisa da assinatura do proprietário.',
  },
  {
    titulo: 'Entrada de energia em ordem',
    texto: 'O padrão e o quadro precisam estar dentro da norma. Se não estiverem, a adequação entra no orçamento.',
  },
] as const

export const CREDITOS = [
  {
    quando: 'De dia',
    titulo: 'A casa usa o que gera',
    texto: 'A geladeira, o chuveiro e o ar-condicionado puxam primeiro a energia do telhado. O que sobra sai pelo medidor para a rua.',
  },
  {
    quando: 'À noite',
    titulo: 'A rede devolve',
    texto: 'Sem sol, a casa puxa energia da distribuidora como sempre. O medidor conta o que entrou e o que saiu.',
  },
  {
    quando: 'No fim do mês',
    titulo: 'A conta fecha a diferença',
    texto: 'O que você mandou para a rede abate o que puxou. Se sobrar, vira crédito e vale por 60 meses.',
  },
] as const

export const REGIOES = [
  'Plano Piloto',
  'Lago Sul',
  'Lago Norte',
  'Águas Claras',
  'Guará',
  'Taguatinga',
  'Sobradinho',
  'Park Way',
  'Jardim Botânico',
  'Vicente Pires',
  'Valparaíso',
  'Águas Lindas',
] as const
