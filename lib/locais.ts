/* Sol e tarifa por estado. Valores médios aproximados:
   - sol: horas de sol pleno por dia na capital (média do ano, plano inclinado);
   - tarifa: R$ por kWh para casas, já com impostos.
   A pessoa pode corrigir a tarifa pela conta de luz dela. */

export interface Local {
  uf: string
  nome: string
  capital: string
  sol: number
  tarifa: number
}

export const LOCAIS: Local[] = [
  { uf: 'AC', nome: 'Acre', capital: 'Rio Branco', sol: 4.6, tarifa: 0.98 },
  { uf: 'AL', nome: 'Alagoas', capital: 'Maceió', sol: 5.4, tarifa: 0.97 },
  { uf: 'AP', nome: 'Amapá', capital: 'Macapá', sol: 5.0, tarifa: 0.86 },
  { uf: 'AM', nome: 'Amazonas', capital: 'Manaus', sol: 4.5, tarifa: 0.99 },
  { uf: 'BA', nome: 'Bahia', capital: 'Salvador', sol: 5.4, tarifa: 0.95 },
  { uf: 'CE', nome: 'Ceará', capital: 'Fortaleza', sol: 5.7, tarifa: 0.92 },
  { uf: 'DF', nome: 'Distrito Federal', capital: 'Brasília', sol: 5.3, tarifa: 0.88 },
  { uf: 'ES', nome: 'Espírito Santo', capital: 'Vitória', sol: 5.0, tarifa: 0.9 },
  { uf: 'GO', nome: 'Goiás', capital: 'Goiânia', sol: 5.4, tarifa: 0.91 },
  { uf: 'MA', nome: 'Maranhão', capital: 'São Luís', sol: 5.2, tarifa: 0.96 },
  { uf: 'MT', nome: 'Mato Grosso', capital: 'Cuiabá', sol: 5.2, tarifa: 1.02 },
  { uf: 'MS', nome: 'Mato Grosso do Sul', capital: 'Campo Grande', sol: 5.2, tarifa: 1.04 },
  { uf: 'MG', nome: 'Minas Gerais', capital: 'Belo Horizonte', sol: 5.3, tarifa: 0.97 },
  { uf: 'PA', nome: 'Pará', capital: 'Belém', sol: 4.9, tarifa: 1.08 },
  { uf: 'PB', nome: 'Paraíba', capital: 'João Pessoa', sol: 5.6, tarifa: 0.84 },
  { uf: 'PR', nome: 'Paraná', capital: 'Curitiba', sol: 4.3, tarifa: 0.82 },
  { uf: 'PE', nome: 'Pernambuco', capital: 'Recife', sol: 5.5, tarifa: 0.9 },
  { uf: 'PI', nome: 'Piauí', capital: 'Teresina', sol: 5.7, tarifa: 0.99 },
  { uf: 'RJ', nome: 'Rio de Janeiro', capital: 'Rio de Janeiro', sol: 4.9, tarifa: 1.12 },
  { uf: 'RN', nome: 'Rio Grande do Norte', capital: 'Natal', sol: 5.8, tarifa: 0.88 },
  { uf: 'RS', nome: 'Rio Grande do Sul', capital: 'Porto Alegre', sol: 4.6, tarifa: 0.89 },
  { uf: 'RO', nome: 'Rondônia', capital: 'Porto Velho', sol: 4.6, tarifa: 0.93 },
  { uf: 'RR', nome: 'Roraima', capital: 'Boa Vista', sol: 5.0, tarifa: 0.9 },
  { uf: 'SC', nome: 'Santa Catarina', capital: 'Florianópolis', sol: 4.4, tarifa: 0.8 },
  { uf: 'SP', nome: 'São Paulo', capital: 'São Paulo', sol: 4.5, tarifa: 0.86 },
  { uf: 'SE', nome: 'Sergipe', capital: 'Aracaju', sol: 5.5, tarifa: 0.87 },
  { uf: 'TO', nome: 'Tocantins', capital: 'Palmas', sol: 5.3, tarifa: 1.0 },
]

export const buscarLocal = (uf: string): Local => LOCAIS.find((local) => local.uf === uf) ?? LOCAIS[6]

/* "no Distrito Federal", "na Bahia", "em São Paulo": a preposição muda com o estado */
const COM_O = ['AC', 'AP', 'AM', 'CE', 'DF', 'ES', 'MA', 'PA', 'PR', 'PI', 'RJ', 'RN', 'RS', 'TO']
const COM_A = ['BA', 'PB']
const preposicao = (uf: string, base: 'em' | 'de') =>
  COM_O.includes(uf) ? (base === 'em' ? 'no' : 'do') : COM_A.includes(uf) ? (base === 'em' ? 'na' : 'da') : base

/** "no Distrito Federal", "na Bahia", "em Minas Gerais" */
export const noEstado = (local: Local) => `${preposicao(local.uf, 'em')} ${local.nome}`
/** "do DF", "da BA", "de SP" */
export const daSigla = (local: Local) => `${preposicao(local.uf, 'de')} ${local.uf}`
/** "em Brasília", "no Rio de Janeiro" */
export const naCapital = (local: Local) => `${local.capital === 'Rio de Janeiro' ? 'no' : 'em'} ${local.capital}`
