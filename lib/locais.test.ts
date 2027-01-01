import { describe, expect, it } from 'vitest'
import { buscarLocal, daSigla, naCapital, noEstado } from './locais'

describe('preposição dos estados', () => {
  it('concorda com o nome do estado', () => {
    expect(noEstado(buscarLocal('DF'))).toBe('no Distrito Federal')
    expect(noEstado(buscarLocal('BA'))).toBe('na Bahia')
    expect(noEstado(buscarLocal('SP'))).toBe('em São Paulo')
    expect(noEstado(buscarLocal('RJ'))).toBe('no Rio de Janeiro')
  })

  it('concorda com a sigla e com a capital', () => {
    expect(daSigla(buscarLocal('DF'))).toBe('do DF')
    expect(daSigla(buscarLocal('PB'))).toBe('da PB')
    expect(daSigla(buscarLocal('MG'))).toBe('de MG')
    expect(naCapital(buscarLocal('RJ'))).toBe('no Rio de Janeiro')
    expect(naCapital(buscarLocal('DF'))).toBe('em Brasília')
  })
})
