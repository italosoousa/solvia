/* Tudo o que muda de uma instaladora para outra fica aqui.
   Para vender o site a outra empresa, basta trocar este arquivo e as cores em app/globals.css. */

export const EMPRESA = {
  nome: 'Solvia',
  assinatura: 'Energia solar para casas',
  cidade: 'Brasília',
  uf: 'DF',
  /** Só números, com DDI e DDD. Número fictício. */
  whatsapp: '5561955500142',
  telefone: '(61) 95550-0142',
  email: 'contato@solvia.exemplo',
  endereco: 'Quadra 12, Lote 4, Setor de Indústria, Brasília, DF',
  desde: 2014,
  instalacoes: 1840,
  garantiaDosPaineis: 25,
  garantiaDaInstalacao: 5,
  garantiaDoInversor: 10,
  /** Potência somada de tudo o que já foi instalado, em MWp. */
  potenciaInstalada: 9.6,
  nota: 4.9,
  avaliacoes: 312,
  crea: 'CREA-DF 00000/D',
  cnpj: '00.000.000/0001-00',
  horario: 'Segunda a sexta, das 8h às 18h',
} as const

/** Premissas do cálculo. São estimativas de mercado, não um orçamento. */
export const PREMISSAS = {
  /** Potência de cada painel, em watts. */
  potenciaDoPainel: 550,
  /** Área de telhado que cada painel ocupa, em m². */
  areaDoPainel: 2.6,
  /** Parte da energia do sol que vira energia útil (perdas de calor, sujeira, cabos, inversor). */
  rendimento: 0.8,
  /** Parte da economia que sobra depois da taxa de uso da rede (Lei 14.300). */
  aproveitamento: 0.92,
  /** Preço instalado por kWp: quanto maior o sistema, menor o preço por kWp. */
  precoPorKwp: [
    { ate: 4, preco: 4200 },
    { ate: 8, preco: 3600 },
    { ate: 15, preco: 3200 },
    { ate: Infinity, preco: 2900 },
  ],
  /** Quanto a tarifa de energia sobe por ano. */
  reajusteDaTarifa: 0.06,
  /** Quanto os painéis perdem de geração por ano. */
  degradacao: 0.006,
  /** Vida útil considerada, em anos. */
  vidaUtil: 25,
  /** kg de CO₂ que deixam de ser emitidos por kWh gerado. */
  co2PorKwh: 0.06,
  /** Quantos painéis cabem no telhado da casa do simulador. */
  painelPorTelhado: 36,
  /** Financiamento: juros ao mês e prazos oferecidos, em meses. */
  jurosAoMes: 0.0149,
  prazos: [36, 60, 84],
} as const
