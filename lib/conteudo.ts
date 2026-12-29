/* Textos e fotos das seções da página. As fotos vêm do Unsplash (uso livre) e são ilustrativas:
   não são obras da empresa fictícia. Para uma instaladora de verdade, troque pelas fotos dela. */

export const foto = (id: string, largura: number) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${largura}&q=75`

export const PROJETOS = [
  {
    foto: 'photo-1780445392694-c95056ed12e2',
    autor: 'smartins20',
    alt: 'Painéis solares sobre um telhado de telha de barro, num bairro residencial',
    local: 'Casa no Lago Norte',
    paineis: 14,
    potencia: '7,70 kWp',
    economia: 'R$ 690 por mês',
  },
  {
    foto: 'photo-1655300256335-beef51a914fe',
    autor: 'wattalot',
    alt: 'Casa de dois andares com painéis solares no telhado',
    local: 'Sobrado em Águas Claras',
    paineis: 10,
    potencia: '5,50 kWp',
    economia: 'R$ 510 por mês',
  },
  {
    foto: 'photo-1780445392792-556e5609c5ab',
    autor: 'smartins20',
    alt: 'Fileira de painéis solares instalada em um telhado de telha',
    local: 'Casa no Guará',
    paineis: 8,
    potencia: '4,40 kWp',
    economia: 'R$ 395 por mês',
  },
  {
    foto: 'photo-1730807908064-c087959dd52c',
    autor: 'uitbundig',
    alt: 'Casa com o telhado quase todo coberto de painéis solares',
    local: 'Casa no Park Way',
    paineis: 22,
    potencia: '12,10 kWp',
    economia: 'R$ 1.180 por mês',
  },
] as const

export const FOTO_DA_EQUIPE = {
  foto: 'photo-1660330589505-9a433a742a7b',
  autor: 'razesolar',
  alt: 'Dois instaladores fixando painéis solares em um telhado',
}

export const FOTO_DA_CHAMADA = {
  foto: 'photo-1624397640148-949b1732bb0a',
  autor: 'wmmead',
  alt: '',
}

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

export const DEPOIMENTOS = [
  {
    texto:
      'A conta era de 780 reais e hoje pago a taxa mínima. O que mais gostei foi ver o projeto do meu telhado antes de assinar qualquer coisa.',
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
      'Financiei em 60 vezes. A parcela ficou perto do que eu pagava de luz, então no bolso quase não mudou, e depois o sistema é meu.',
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
    texto: 'Abaixo disso, a maior parte da conta já é o mínimo que a distribuidora cobra, e a economia fica pequena.',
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
