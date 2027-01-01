import { describe, expect, it } from 'vitest'
import { CONSUMO_MINIMO, formatarNumero, formatarReais, parcelaDoFinanciamento, simular } from './calculo'
import { DEPOIMENTOS, DUVIDAS, EQUIPAMENTOS, PROJETOS } from './conteudo'
import { EMPRESA, PREMISSAS } from './empresa'
import { buscarLocal } from './locais'

const local = buscarLocal(EMPRESA.uf)
const simularProjeto = (projeto: (typeof PROJETOS)[number]) =>
  simular({ conta: projeto.conta, tarifa: local.tarifa, sol: local.sol, ligacao: projeto.ligacao })
const semEspacoDuro = (texto: string) => texto.replace(/\s/g, ' ')
const projetoDe = (onde: string) => {
  const projeto = PROJETOS.find((item) => item.local.endsWith(onde))
  if (!projeto) throw new Error(`Nenhum projeto em ${onde}`)
  return projeto
}

describe('projetos da página', () => {
  it.each(PROJETOS.map((projeto) => [projeto.local, projeto] as const))(
    '%s mostra os números que o simulador dá para a mesma conta',
    (_, projeto) => {
      const s = simularProjeto(projeto)
      expect(projeto.paineis).toBe(s.paineis)
      expect(projeto.potencia).toBe(`${formatarNumero(s.potencia, 2)} kWp`)
      expect(projeto.economia).toBe(`${semEspacoDuro(formatarReais(s.economiaMensal))} por mês`)
    },
  )
})

describe('depoimentos', () => {
  it('cada um cita o sistema do projeto do mesmo bairro', () => {
    for (const depoimento of DEPOIMENTOS) {
      expect(depoimento.sistema).toBe(`${projetoDe(depoimento.onde).paineis} painéis`)
    }
  })

  it('a conta de antes e a de hoje são as do simulador', () => {
    const depoimento = DEPOIMENTOS[0]
    const projeto = projetoDe(depoimento.onde)
    const [antes, hoje] = [...depoimento.texto.matchAll(/\d+/g)].map(Number)
    expect(antes).toBe(projeto.conta)
    // "perto de 110": a conta nova, arredondada para a dezena
    expect(hoje).toBe(Math.round(simularProjeto(projeto).contaNova / 10) * 10)
  })

  it('quem financiou em 60 vezes paga uma parcela perto da economia', () => {
    const depoimento = DEPOIMENTOS.find((item) => item.texto.includes('60 vezes'))!
    const s = simularProjeto(projetoDe(depoimento.onde))
    const parcela = parcelaDoFinanciamento(s.investimento, 60, PREMISSAS.jurosAoMes)
    expect(PREMISSAS.prazos).toContain(60)
    expect(Math.abs(parcela - s.economiaMensal) / s.economiaMensal).toBeLessThan(0.05)
  })
})

describe('textos com números das premissas', () => {
  it('as dúvidas citam o consumo mínimo, a garantia e a perda anual do cálculo', () => {
    const texto = DUVIDAS.map((duvida) => duvida.resposta).join(' ')
    expect(texto).toContain(`${CONSUMO_MINIMO.mono}, ${CONSUMO_MINIMO.bi} ou ${CONSUMO_MINIMO.tri} kWh`)
    expect(texto).toContain(`garantia de geração de ${EMPRESA.garantiaDosPaineis} anos`)
    expect(PREMISSAS.degradacao).toBeLessThan(0.01)
    expect(PREMISSAS.vidaUtil).toBe(EMPRESA.garantiaDosPaineis)
  })

  it('o kit cita a potência do painel usada no cálculo', () => {
    expect(EQUIPAMENTOS[0].nome).toBe(`Painéis de ${PREMISSAS.potenciaDoPainel} W`)
    expect(EQUIPAMENTOS[0].texto).toContain(`${EMPRESA.garantiaDosPaineis} anos`)
  })
})
