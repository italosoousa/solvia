import { PREMISSAS } from './empresa'

export type Ligacao = 'mono' | 'bi' | 'tri'

/** Consumo mínimo que a distribuidora cobra mesmo com solar, em kWh por mês. */
export const CONSUMO_MINIMO: Record<Ligacao, number> = { mono: 30, bi: 50, tri: 100 }

export interface Entrada {
  /** Valor médio da conta de luz, em reais por mês. */
  conta: number
  /** Preço do kWh, em reais. */
  tarifa: number
  /** Horas de sol pleno por dia. */
  sol: number
  ligacao: Ligacao
}

export interface Simulacao {
  /** Consumo estimado da casa, em kWh por mês. */
  consumo: number
  paineis: number
  /** Potência do sistema, em kWp. */
  potencia: number
  /** Geração estimada, em kWh por mês. */
  geracao: number
  /** Área de telhado ocupada, em m². */
  area: number
  /** Parte do consumo que os painéis compensam, de 0 a 1. O resto é o consumo mínimo. */
  cobertura: number
  /** Economia no primeiro ano, em reais inteiros por mês: o mesmo valor vale para todas as contas seguintes. */
  economiaMensal: number
  /** Quanto a conta passa a custar, em reais por mês. */
  contaNova: number
  /** Parte da conta que deixa de ser paga, de 0 a 1. */
  reducao: number
  /** Investimento estimado, em reais. */
  investimento: number
  /** Anos até a economia pagar o investimento; null se não se paga na vida útil. */
  retorno: number | null
  /** Economia somada na vida útil, já descontado o investimento. */
  ganhoNaVidaUtil: number
  /** Toneladas de CO₂ evitadas por ano. */
  co2PorAno: number
}

const precoPorKwp = (potencia: number) =>
  PREMISSAS.precoPorKwp.find((faixa) => potencia <= faixa.ate)!.preco

/** Calcula o sistema solar que zera o consumo compensável de uma casa. */
export function simular({ conta, tarifa, sol, ligacao }: Entrada): Simulacao {
  const consumo = tarifa > 0 ? conta / tarifa : 0
  // O consumo mínimo é cobrado de qualquer jeito: não adianta gerar para cobrir essa parte
  const compensavel = Math.max(0, consumo - CONSUMO_MINIMO[ligacao])
  const geracaoPorKwp = sol * 30 * PREMISSAS.rendimento

  const paineis = geracaoPorKwp > 0 ? Math.ceil((compensavel / geracaoPorKwp) * 1000 / PREMISSAS.potenciaDoPainel) : 0
  const potencia = (paineis * PREMISSAS.potenciaDoPainel) / 1000
  const geracao = potencia * geracaoPorKwp
  const aproveitada = Math.min(geracao, compensavel)

  // Em reais inteiros, como aparece na tela: assim conta nova, economia do ano e parcelas fecham entre si
  const economiaMensal = Math.round(aproveitada * tarifa * PREMISSAS.aproveitamento)
  const investimento = potencia * precoPorKwp(potencia)

  // Ano a ano: a tarifa sobe e os painéis geram um pouco menos
  let acumulado = 0
  let retorno: number | null = null
  for (let ano = 1; ano <= PREMISSAS.vidaUtil; ano++) {
    const doAno =
      economiaMensal * 12 * (1 + PREMISSAS.reajusteDaTarifa) ** (ano - 1) * (1 - PREMISSAS.degradacao) ** (ano - 1)
    if (retorno === null && investimento > 0 && acumulado + doAno >= investimento) {
      retorno = ano - 1 + (investimento - acumulado) / doAno
    }
    acumulado += doAno
  }

  // Sistema que não se paga na vida útil (conta colada no mínimo) não é recomendado
  if (retorno === null) {
    return {
      consumo,
      paineis: 0,
      potencia: 0,
      geracao: 0,
      area: 0,
      cobertura: 0,
      economiaMensal: 0,
      contaNova: conta,
      reducao: 0,
      investimento: 0,
      retorno: null,
      ganhoNaVidaUtil: 0,
      co2PorAno: 0,
    }
  }

  return {
    consumo,
    paineis,
    potencia,
    geracao,
    area: paineis * PREMISSAS.areaDoPainel,
    cobertura: consumo > 0 ? aproveitada / consumo : 0,
    economiaMensal,
    contaNova: Math.max(0, conta - economiaMensal),
    reducao: conta > 0 ? economiaMensal / conta : 0,
    investimento,
    retorno,
    ganhoNaVidaUtil: acumulado - investimento,
    co2PorAno: (geracao * 12 * PREMISSAS.co2PorKwh) / 1000,
  }
}

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const numero = (casas: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

export const formatarReais = (valor: number) => reais.format(Math.round(valor))
export const formatarNumero = (valor: number, casas = 0) => numero(casas).format(valor)

/** "4 anos e 3 meses" */
export function formatarRetorno(anos: number | null): string {
  if (anos === null) return 'mais de 25 anos'
  const meses = Math.round(anos * 12)
  const a = Math.floor(meses / 12)
  const m = meses % 12
  const partes = []
  if (a > 0) partes.push(a === 1 ? '1 ano' : `${a} anos`)
  if (m > 0) partes.push(m === 1 ? '1 mês' : `${m} meses`)
  return partes.join(' e ') || 'menos de 1 mês'
}

/** Parcela fixa de um financiamento (tabela Price). Com juros zero, é só o valor dividido pelos meses. */
export function parcelaDoFinanciamento(valor: number, meses: number, jurosAoMes: number): number {
  if (valor <= 0 || meses <= 0) return 0
  if (jurosAoMes <= 0) return valor / meses
  return (valor * jurosAoMes) / (1 - (1 + jurosAoMes) ** -meses)
}

export interface PontoDaProjecao {
  ano: number
  /** Tudo o que a casa terá gasto com energia até este ano, sem painéis. */
  semSolar: number
  /** O mesmo, com painéis: o investimento mais o que sobra da conta. */
  comSolar: number
}

/** Gasto somado com energia, ano a ano, com e sem painéis. A diferença no último ano é o ganho na vida útil. */
export function projetar(conta: number, s: Pick<Simulacao, 'economiaMensal' | 'investimento'>): PontoDaProjecao[] {
  const pontos: PontoDaProjecao[] = [{ ano: 0, semSolar: 0, comSolar: s.investimento }]
  let semSolar = 0
  let comSolar = s.investimento
  for (let ano = 1; ano <= PREMISSAS.vidaUtil; ano++) {
    const reajuste = (1 + PREMISSAS.reajusteDaTarifa) ** (ano - 1)
    const contaDoAno = conta * 12 * reajuste
    const economiaDoAno = s.economiaMensal * 12 * reajuste * (1 - PREMISSAS.degradacao) ** (ano - 1)
    semSolar += contaDoAno
    comSolar += contaDoAno - economiaDoAno
    pontos.push({ ano, semSolar, comSolar })
  }
  return pontos
}

/** O valor como formatarReaisCurto o mostra: milhares inteiros ou décimos de milhão. */
export function arredondarCurto(valor: number): number {
  const passo = valor >= 999_500 ? 100_000 : valor >= 10_000 ? 1000 : 1
  return Math.round(valor / passo) * passo
}

/** "R$ 296 mil", "R$ 1,2 milhão": para valores grandes em pouco espaço. */
export function formatarReaisCurto(valor: number): string {
  if (valor >= 999_500) {
    const milhoes = valor / 1_000_000
    return `R$ ${formatarNumero(milhoes, 1)} ${milhoes < 1.95 ? 'milhão' : 'milhões'}`
  }
  if (valor >= 10_000) return `R$ ${formatarNumero(valor / 1000)} mil`
  return formatarReais(valor)
}

/** Lê um valor em reais colado de qualquer jeito: "R$ 1.250,90", "450.50", "1250". Só os reais inteiros contam. */
export function lerReais(texto: string): number {
  const limpo = texto.replace(/[^\d.,]/g, '')
  // Com vírgula, ela separa os centavos; sem vírgula, um ponto seguido de um ou dois dígitos no fim também
  const inteiros = limpo.includes(',') ? limpo.split(',')[0] : limpo.replace(/\.\d{1,2}$/, '')
  return Number(inteiros.replace(/\D/g, '')) || 0
}
