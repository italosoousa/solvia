import { describe, expect, it } from 'vitest'
import { arredondarCurto, formatarReaisCurto, formatarRetorno, lerReais, parcelaDoFinanciamento, projetar, simular } from './calculo'

const casa = { conta: 450, tarifa: 0.9, sol: 5, ligacao: 'bi' as const }

describe('simular', () => {
  it('dimensiona os painéis pelo consumo que dá para compensar', () => {
    const s = simular(casa)
    // 450 / 0,90 = 500 kWh; menos os 50 do mínimo = 450 kWh
    // cada kWp gera 5 × 30 × 0,8 = 120 kWh; 450 / 120 = 3,75 kWp; 3750 / 550 = 6,8 → 7 painéis
    expect(s.consumo).toBeCloseTo(500)
    expect(s.paineis).toBe(7)
    expect(s.potencia).toBeCloseTo(3.85)
    expect(s.geracao).toBeCloseTo(462)
    expect(s.area).toBeCloseTo(18.2)
  })

  it('não conta como economia a energia que passa do consumo compensável', () => {
    const s = simular(casa)
    // aproveita 450 kWh (não os 462 gerados): 450 × 0,90 × 0,92 = 372,60, que vira R$ 373
    expect(s.economiaMensal).toBe(373)
    expect(s.contaNova).toBe(77)
    expect(s.reducao).toBeCloseTo(373 / 450)
  })

  it('mostra como cobertura só o consumo que dá para compensar', () => {
    // 450 dos 500 kWh: os outros 50 são o consumo mínimo da ligação bifásica
    expect(simular(casa).cobertura).toBeCloseTo(0.9)
  })

  it('fecha a conta em reais inteiros: conta nova + economia = conta de hoje', () => {
    for (const conta of [80, 137, 450, 999, 2000, 9999]) {
      for (const tarifa of [0.3, 0.8, 0.88, 1.12, 2]) {
        const s = simular({ conta, tarifa, sol: 5.3, ligacao: 'bi' })
        expect(Number.isInteger(s.economiaMensal)).toBe(true)
        expect(s.contaNova + s.economiaMensal).toBe(conta)
        for (const valor of Object.values(s)) if (valor !== null) expect(Number.isFinite(valor)).toBe(true)
      }
    }
  })

  it('não recomenda um sistema que não se paga na vida útil', () => {
    // 80 / 0,78 = 102,6 kWh; só 2,6 kWh passam do mínimo da ligação trifásica: um painel nunca se pagaria
    const s = simular({ conta: 80, tarifa: 0.78, sol: 5.3, ligacao: 'tri' })
    expect(s.paineis).toBe(0)
    expect(s.economiaMensal).toBe(0)
    expect(s.investimento).toBe(0)
    expect(s.contaNova).toBe(80)
    expect(s.ganhoNaVidaUtil).toBe(0)
  })

  it('sempre que recomenda painéis, o ganho na vida útil é positivo', () => {
    for (const conta of [80, 90, 120, 200, 450, 2000, 9999]) {
      for (const ligacao of ['mono', 'bi', 'tri'] as const) {
        const s = simular({ conta, tarifa: 0.88, sol: 5.3, ligacao })
        if (s.paineis > 0) {
          expect(s.retorno).not.toBeNull()
          expect(s.ganhoNaVidaUtil).toBeGreaterThan(0)
          expect(s.economiaMensal).toBeGreaterThan(0)
        }
      }
    }
  })

  it('estima investimento e retorno', () => {
    const s = simular(casa)
    expect(s.investimento).toBeCloseTo(3.85 * 4200)
    expect(s.retorno).toBeGreaterThan(3)
    expect(s.retorno).toBeLessThan(4)
    expect(s.ganhoNaVidaUtil).toBeGreaterThan(s.investimento)
  })

  it('não recomenda painel para quem já paga só o mínimo', () => {
    const s = simular({ conta: 40, tarifa: 0.9, sol: 5, ligacao: 'bi' })
    expect(s.paineis).toBe(0)
    expect(s.economiaMensal).toBe(0)
    expect(s.investimento).toBe(0)
    expect(s.retorno).toBeNull()
    expect(s.contaNova).toBe(40)
  })

  it('pede mais painéis onde tem menos sol', () => {
    expect(simular({ ...casa, sol: 4.3 }).paineis).toBeGreaterThan(simular({ ...casa, sol: 5.8 }).paineis)
  })

  it('não quebra com tarifa zerada', () => {
    const s = simular({ ...casa, tarifa: 0 })
    expect(s.paineis).toBe(0)
    expect(Number.isFinite(s.contaNova)).toBe(true)
  })
})

describe('formatarRetorno', () => {
  it('escreve anos e meses', () => {
    expect(formatarRetorno(4.25)).toBe('4 anos e 3 meses')
    expect(formatarRetorno(1)).toBe('1 ano')
    expect(formatarRetorno(null)).toBe('mais de 25 anos')
  })
})

describe('parcelaDoFinanciamento', () => {
  it('sem juros, divide o valor pelos meses', () => {
    expect(parcelaDoFinanciamento(12000, 60, 0)).toBeCloseTo(200)
  })

  it('com juros, a soma das parcelas passa do valor financiado', () => {
    const parcela = parcelaDoFinanciamento(16170, 60, 0.0149)
    // 1,0149^60 ≈ 2,429; 16170 × 0,0149 / (1 − 1/2,429) ≈ 409,6
    expect(parcela).toBeGreaterThan(405)
    expect(parcela).toBeLessThan(414)
    expect(parcela * 60).toBeGreaterThan(16170)
  })

  it('prazo maior dá parcela menor', () => {
    expect(parcelaDoFinanciamento(20000, 84, 0.0149)).toBeLessThan(parcelaDoFinanciamento(20000, 36, 0.0149))
  })

  it('não quebra com valor ou prazo zerado', () => {
    expect(parcelaDoFinanciamento(0, 60, 0.0149)).toBe(0)
    expect(parcelaDoFinanciamento(1000, 0, 0.0149)).toBe(0)
  })
})

describe('projetar', () => {
  it('começa no investimento e termina com a diferença igual ao ganho na vida útil', () => {
    const s = simular(casa)
    const pontos = projetar(casa.conta, s)
    expect(pontos).toHaveLength(26)
    expect(pontos[0]).toEqual({ ano: 0, semSolar: 0, comSolar: s.investimento })
    const fim = pontos[25]
    expect(fim.semSolar - fim.comSolar).toBeCloseTo(s.ganhoNaVidaUtil, 2)
  })

  it('no primeiro ano, sem solar a casa gasta doze contas', () => {
    expect(projetar(450, simular(casa))[1].semSolar).toBeCloseTo(5400)
  })

  it('sem sistema, as duas linhas são iguais', () => {
    const fim = projetar(100, { economiaMensal: 0, investimento: 0 })[25]
    expect(fim.comSolar).toBeCloseTo(fim.semSolar)
  })
})

describe('formatarReaisCurto', () => {
  it('encurta milhares e milhões', () => {
    expect(formatarReaisCurto(8400).replace(/\s/g, ' ')).toBe('R$ 8.400')
    expect(formatarReaisCurto(296_400)).toBe('R$ 296 mil')
    expect(formatarReaisCurto(1_240_000)).toBe('R$ 1,2 milhão')
    expect(formatarReaisCurto(2_600_000)).toBe('R$ 2,6 milhões')
  })

  it('arredonda como o texto curto, para a diferença bater com os dois totais da tela', () => {
    expect(arredondarCurto(296_400)).toBe(296_000)
    expect(arredondarCurto(60_700)).toBe(61_000)
    expect(arredondarCurto(1_240_000)).toBe(1_200_000)
    expect(arredondarCurto(8_400.4)).toBe(8_400)
    // 296 mil − 61 mil = 235 mil, e não os 236 mil da diferença exata
    expect(formatarReaisCurto(arredondarCurto(296_400) - arredondarCurto(60_700))).toBe('R$ 235 mil')
  })
})

describe('lerReais', () => {
  it('fica com os reais inteiros de um valor colado', () => {
    expect(lerReais('R$ 1.250,90')).toBe(1250)
    expect(lerReais('450.50')).toBe(450)
    expect(lerReais('450,5')).toBe(450)
    expect(lerReais('1.250')).toBe(1250)
    expect(lerReais('1250')).toBe(1250)
    expect(lerReais('R$ 780')).toBe(780)
    expect(lerReais('abc')).toBe(0)
  })
})
