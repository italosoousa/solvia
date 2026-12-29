import { describe, expect, it } from 'vitest'
import { formatarReaisCurto, formatarRetorno, parcelaDoFinanciamento, projetar, simular } from './calculo'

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
    // aproveita 450 kWh (não os 462 gerados): 450 × 0,90 × 0,92 = 372,60
    expect(s.economiaMensal).toBeCloseTo(372.6)
    expect(s.contaNova).toBeCloseTo(77.4)
    expect(s.reducao).toBeCloseTo(0.828)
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
})
