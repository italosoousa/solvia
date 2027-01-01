'use client'

import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useMemo, useRef, useState } from 'react'
import { CAPACIDADE_DO_TELHADO, SOL_DE_SOBRA } from '@/cena/cenaSolar'
import {
  CONSUMO_MINIMO,
  arredondarCurto,
  formatarNumero,
  formatarReais,
  formatarReaisCurto,
  formatarRetorno,
  lerReais,
  parcelaDoFinanciamento,
  projetar,
  type PontoDaProjecao,
  simular,
  type Ligacao,
} from '@/lib/calculo'
import { EMPRESA, PREMISSAS } from '@/lib/empresa'
import { LOCAIS, buscarLocal, daSigla, naCapital, noEstado } from '@/lib/locais'
import { Palco } from './Palco'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const LIGACOES: { id: Ligacao; nome: string; fases: number }[] = [
  { id: 'mono', nome: 'Monofásica', fases: 1 },
  { id: 'bi', nome: 'Bifásica', fases: 2 },
  { id: 'tri', nome: 'Trifásica', fases: 3 },
]

const ATALHOS = [200, 400, 800, 1500]
const CONTA_MINIMA = 80
const CONTA_MAXIMA = 2000
const TARIFA_MINIMA = 0.3
const TARIFA_MAXIMA = 2

const relogio = (hora: number) => {
  const minutos = Math.round((6 + hora * 12) * 60)
  return `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, '0')}`
}

/** As chaves do disjuntor geral: uma, duas ou três, conforme a ligação. */
function Chaves({ fases }: { fases: number }) {
  return (
    <svg className="chaves" viewBox="0 0 26 16" aria-hidden="true">
      {Array.from({ length: fases }, (_, i) => (
        <rect key={i} x={13 - fases * 4 + i * 8 + 1} y="1" width="6" height="14" rx="2" />
      ))}
    </svg>
  )
}

/** Gasto somado com energia em 25 anos, com e sem painéis, e o ponto em que o sistema se paga. */
function Projecao({ pontos, retorno }: { pontos: PontoDaProjecao[]; retorno: number | null }) {
  const fim = pontos[pontos.length - 1]
  const teto = Math.max(fim.semSolar, fim.comSolar, 1)
  const x = (ano: number) => (ano / fim.ano) * 300
  const y = (valor: number) => 116 - (valor / teto) * 108
  const linha = (chave: 'semSolar' | 'comSolar') => pontos.map((p) => `${x(p.ano)},${y(p[chave])}`).join(' ')
  // No ano em que o sistema se paga, as duas linhas se cruzam
  let cruzamento: { x: number; y: number } | null = null
  if (retorno !== null && retorno < fim.ano) {
    const antes = pontos[Math.floor(retorno)]
    const depois = pontos[Math.floor(retorno) + 1]
    const valor = antes.semSolar + (depois.semSolar - antes.semSolar) * (retorno - antes.ano)
    cruzamento = { x: x(retorno), y: y(valor) }
  }
  return (
    <figure className="projecao">
      <div className="projecao-grafico">
      <svg viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label="Gráfico do gasto somado com energia em 25 anos, com e sem painéis">
        <polygon className="projecao-ganho" points={`${linha('semSolar')} ${[...pontos].reverse().map((p) => `${x(p.ano)},${y(p.comSolar)}`).join(' ')}`} />
        <polyline className="projecao-sem" points={linha('semSolar')} />
        <polyline className="projecao-com" points={linha('comSolar')} />
      </svg>
      {cruzamento && (
        <span className="projecao-marca" style={{ left: `${(cruzamento.x / 300) * 100}%`, top: `${(cruzamento.y / 120) * 100}%` }}>
          <b>se paga aqui</b>
        </span>
      )}
      </div>
      <figcaption>
        <span>Hoje</span>
        <span>{fim.ano} anos</span>
      </figcaption>
    </figure>
  )
}

export function Simulador() {
  const raiz = useRef<HTMLElement>(null)
  // Depois da vírgula vêm os centavos, que o campo da conta não usa: os dígitos seguintes são ignorados
  const nosCentavos = useRef(false)
  const [conta, setConta] = useState(450)
  const [uf, setUf] = useState<string>(EMPRESA.uf)
  const [ligacao, setLigacao] = useState<Ligacao>('bi')
  const [tarifaInformada, setTarifaInformada] = useState<number | null>(null)
  // O que a pessoa está digitando na tarifa; fora da digitação, o campo mostra o valor em uso
  const [tarifaDigitada, setTarifaDigitada] = useState<string | null>(null)
  const [hora, setHora] = useState(0.5)
  const [pose, setPose] = useState(0)
  const [dentro, setDentro] = useState(true)
  const [prazo, setPrazo] = useState(0)
  const [nome, setNome] = useState('')

  const local = buscarLocal(uf)
  const tarifa = tarifaInformada ?? local.tarifa
  const s = useMemo(() => simular({ conta, tarifa, sol: local.sol, ligacao }), [conta, tarifa, local.sol, ligacao])
  const pontos = useMemo(() => projetar(conta, s), [conta, s])
  const semSistema = s.paineis === 0

  useGSAP(
    () => {
      // O ângulo da câmera e a barra de resumo dependem de onde a página está: valem com ou sem animação
      ScrollTrigger.create({
        trigger: raiz.current,
        start: 'top top',
        end: 'bottom bottom',
        onToggle: (self) => setDentro(self.isActive),
        onRefresh: (self) => setDentro(self.isActive || self.progress === 0),
      })
      gsap.utils.toArray<HTMLElement>('[data-pose]', raiz.current).forEach((passo) => {
        ScrollTrigger.create({
          trigger: passo,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => {
            if (self.isActive) setPose(Number(passo.dataset.pose))
          },
        })
      })

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // O dia passa conforme a página rola: sol nascendo na abertura, fim de tarde no pedido de orçamento
        ScrollTrigger.create({
          trigger: raiz.current,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => setHora(0.13 + self.progress * 0.8),
          onRefresh: (self) => setHora(0.13 + self.progress * 0.8),
        })
        gsap.utils.toArray<HTMLElement>('[data-entra]', raiz.current).forEach((bloco) => {
          gsap.from(bloco, {
            // Só a opacidade: o cartão ainda não revelado continua alcançável pelo teclado (Tab rola até ele)
            opacity: 0,
            y: 40,
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: { trigger: bloco, start: 'top 85%', once: true },
          })
        })
        // As barras da conta crescem quando a comparação aparece
        gsap.from('.barra-cheia', {
          scaleY: 0,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.12,
          scrollTrigger: { trigger: '.barras', start: 'top 85%', once: true },
        })
      })
    },
    // Sem sistema, dois passos somem: os gatilhos são refeitos para os passos que ficaram
    { scope: raiz, dependencies: [semSistema], revertOnUpdate: true },
  )

  const passaDoTelhado = s.paineis > CAPACIDADE_DO_TELHADO
  const alturaDoSol = Math.sin(Math.PI * (0.06 + 0.88 * hora))
  const gerandoAgora = s.potencia * PREMISSAS.rendimento * alturaDoSol
  const mandandoParaARede = !semSistema && alturaDoSol > SOL_DE_SOBRA
  const nomeDaLigacao = LIGACOES.find((item) => item.id === ligacao)!.nome.toLowerCase()
  const textoDosPaineis = s.paineis === 1 ? '1 painel' : `${s.paineis} painéis`
  const contaNoTrilho = Math.min(CONTA_MAXIMA, Math.max(CONTA_MINIMA, conta))
  const fim = pontos[pontos.length - 1]
  // A diferença sai dos dois totais como aparecem na tela, para a subtração de quem lê dar o mesmo número
  const diferencaEmVidaUtil = arredondarCurto(fim.semSolar) - arredondarCurto(fim.comSolar)

  const parcela = prazo ? parcelaDoFinanciamento(s.investimento, prazo, PREMISSAS.jurosAoMes) : 0
  const diferenca = parcela - s.economiaMensal

  const mudarTarifa = (valor: number) => {
    const limitada = Math.round(Math.min(TARIFA_MAXIMA, Math.max(TARIFA_MINIMA, valor)) * 100) / 100
    setTarifaInformada(Math.abs(limitada - local.tarifa) < 0.001 ? null : limitada)
  }

  const passos = [
    { pose: 0, id: 'conta-de-luz', nome: 'Conta de luz' },
    { pose: 1, id: 'sistema', nome: 'Sistema' },
    { pose: 2, id: 'dia-de-sol', nome: 'Dia de sol' },
    { pose: 3, id: 'economia', nome: 'Economia' },
    ...(semSistema
      ? []
      : [
          { pose: 4, id: 'em-25-anos', nome: 'Em 25 anos' },
          { pose: 5, id: 'pagamento', nome: 'Pagamento' },
        ]),
    { pose: 6, id: 'orcamento', nome: 'Orçamento' },
  ]
  const mostrarResumo = dentro && pose > 0 && pose < 6 && !semSistema

  const mensagem = [
    `Olá! Fiz uma simulação no site da ${EMPRESA.nome}.`,
    nome.trim() ? `Meu nome é ${nome.trim()}.` : '',
    `Conta de luz: ${formatarReais(conta)} por mês (${local.nome}, ligação ${nomeDaLigacao}).`,
    ...(semSistema
      ? ['O simulador não indicou painéis para essa conta, mas quero conversar com um consultor.']
      : [
          `Sistema simulado: ${textoDosPaineis}, ${formatarNumero(s.potencia, 2)} kWp.`,
          `Economia estimada: ${formatarReais(s.economiaMensal)} por mês.`,
          prazo ? `Quero pagar em ${prazo} vezes.` : 'Quero pagar à vista.',
          'Quero receber um orçamento.',
        ]),
  ]
    .filter(Boolean)
    .join('\n')
  const linkDoWhatsapp = `https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent(mensagem)}`

  return (
    <section className="simulador" id="simular" ref={raiz}>
      <div className="palco">
        <Palco paineis={s.paineis} hora={hora} pose={pose} />
        <p className="palco-hora" aria-hidden="true">
          <strong>{relogio(hora)}</strong>
          <span>{semSistema ? 'sem painéis' : `gerando ${formatarNumero(gerandoAgora, 1)} kW`}</span>
          {mandandoParaARede && <span className="palco-rede">sobra indo para a rede</span>}
        </p>
        <p className={`palco-dica${pose === 0 ? '' : ' palco-dica-some'}`} aria-hidden="true">
          Arraste a casa para girar
        </p>
        <nav className="trilho" aria-label="Passos da simulação">
          {passos.map((passo) => (
            <a key={passo.id} href={`#${passo.id}`} aria-current={pose === passo.pose ? 'step' : undefined}>
              <span>{passo.nome}</span>
            </a>
          ))}
        </nav>
      </div>

      <div className="passos">
        <div className="passo passo-entrada" id="conta-de-luz" data-pose="0">
          <div className="abertura">
            <h1>Veja a sua casa gerando a própria energia</h1>
            <p>
              Informe a conta de luz. A casa recebe os painéis de que precisa e você descobre quanto passa a pagar.
            </p>
            <ul className="provas">
              <li>
                <strong>{formatarNumero(EMPRESA.nota, 1)}</strong> de 5 em {EMPRESA.avaliacoes} avaliações
              </li>
              <li>
                <strong>{EMPRESA.instalacoes.toLocaleString('pt-BR')}</strong> telhados desde {EMPRESA.desde}
              </li>
            </ul>
          </div>

          <form className="cartao ficha" onSubmit={(evento) => evento.preventDefault()}>
            <div className="campo campo-conta">
              <label htmlFor="conta-valor">Quanto vem a sua conta de luz por mês?</label>
              <div className="conta-valor">
                <span>R$</span>
                <input
                  id="conta-valor"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={conta ? conta.toLocaleString('pt-BR') : ''}
                  onKeyDown={(evento) => {
                    if (evento.key === ',') {
                      nosCentavos.current = true
                      evento.preventDefault()
                    } else if (evento.key === 'Backspace' || evento.key === 'Delete') nosCentavos.current = false
                    else if (nosCentavos.current && /^\d$/.test(evento.key)) evento.preventDefault()
                  }}
                  onChange={(evento) =>
                    // "450,50" colado vale 450: só a parte inteira entra na conta
                    setConta(Math.min(9999, Number(evento.target.value.split(',')[0].replace(/\D/g, '')) || 0))
                  }
                  onPaste={(evento) => {
                    // Valor colado pode vir com ponto nos centavos ("450.50"): é lido inteiro, e não dígito a dígito
                    evento.preventDefault()
                    nosCentavos.current = false
                    setConta(Math.min(9999, lerReais(evento.clipboardData.getData('text'))))
                  }}
                  onBlur={() => {
                    nosCentavos.current = false
                    setConta((valor) => Math.max(CONTA_MINIMA, valor))
                  }}
                />
              </div>
              <input
                id="conta"
                type="range"
                aria-label="Valor da conta de luz"
                min={CONTA_MINIMA}
                max={CONTA_MAXIMA}
                step={10}
                value={contaNoTrilho}
                onChange={(evento) => setConta(Number(evento.target.value))}
                style={{ '--cheio': `${((contaNoTrilho - CONTA_MINIMA) / (CONTA_MAXIMA - CONTA_MINIMA)) * 100}%` } as React.CSSProperties}
              />
              <div className="atalhos" role="group" aria-label="Valores comuns">
                {ATALHOS.map((valor) => (
                  <button key={valor} type="button" aria-pressed={conta === valor} onClick={() => setConta(valor)}>
                    {formatarReais(valor)}
                  </button>
                ))}
              </div>
            </div>

            <div className="ficha-linha">
              <div className="campo">
                <label htmlFor="uf">Onde fica a casa</label>
                <div className="seletor">
                  <select
                    id="uf"
                    value={uf}
                    onChange={(evento) => {
                      setUf(evento.target.value)
                      setTarifaInformada(null)
                      setTarifaDigitada(null)
                    }}
                  >
                    {LOCAIS.map((item) => (
                      <option key={item.uf} value={item.uf}>
                        {item.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="dica">
                  {formatarNumero(local.sol, 1)} h de sol pleno por dia {naCapital(local)}
                </p>
              </div>

              <fieldset className="campo">
                <legend>Tipo de ligação</legend>
                <div className="opcoes">
                  {LIGACOES.map((item) => (
                    <label key={item.id}>
                      <input
                        type="radio"
                        name="ligacao"
                        value={item.id}
                        checked={ligacao === item.id}
                        onChange={() => setLigacao(item.id)}
                      />
                      <span>
                        <Chaves fases={item.fases} />
                        {item.nome}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="dica">Conte as chaves do disjuntor geral: uma, duas ou três</p>
              </fieldset>
            </div>

            <div className="tarifa">
              <label htmlFor="tarifa">Preço do kWh</label>
              <div className="passador">
                <button
                  type="button"
                  aria-label="Diminuir a tarifa em um centavo"
                  disabled={tarifa <= TARIFA_MINIMA}
                  onClick={() => {
                    setTarifaDigitada(null)
                    mudarTarifa(tarifa - 0.01)
                  }}
                >
                  −
                </button>
                <span>R$</span>
                <input
                  id="tarifa"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={4}
                  value={tarifaDigitada ?? formatarNumero(tarifa, 2)}
                  onFocus={(evento) => evento.target.select()}
                  onChange={(evento) => {
                    // Aceita vírgula ou ponto; o valor só passa a valer quando está dentro da faixa
                    const texto = evento.target.value.replace(/[^\d.,]/g, '')
                    setTarifaDigitada(texto)
                    const valor = Number(texto.replace(',', '.'))
                    if (valor >= TARIFA_MINIMA && valor <= TARIFA_MAXIMA) mudarTarifa(valor)
                  }}
                  onPaste={(evento) => {
                    // "R$ 1,05" colado não cabe nos quatro caracteres do campo: vale o número que veio dentro
                    const achado = evento.clipboardData.getData('text').match(/\d+(?:[.,]\d+)?/)
                    evento.preventDefault()
                    if (!achado) return
                    setTarifaDigitada(null)
                    mudarTarifa(Number(achado[0].replace(',', '.')))
                  }}
                  onBlur={() => {
                    const valor = Number((tarifaDigitada ?? '').replace(',', '.'))
                    if (valor > 0) mudarTarifa(valor)
                    setTarifaDigitada(null)
                  }}
                  onKeyDown={(evento) => {
                    if (evento.key === 'Enter') evento.currentTarget.blur()
                  }}
                />
                <button
                  type="button"
                  aria-label="Aumentar a tarifa em um centavo"
                  disabled={tarifa >= TARIFA_MAXIMA}
                  onClick={() => {
                    setTarifaDigitada(null)
                    mudarTarifa(tarifa + 0.01)
                  }}
                >
                  +
                </button>
              </div>
              {tarifaInformada === null ? (
                <p className="dica">Média do estado. O valor exato está na sua conta de luz.</p>
              ) : (
                <button
                  type="button"
                  className="tarifa-volta"
                  onClick={() => {
                    setTarifaDigitada(null)
                    setTarifaInformada(null)
                  }}
                >
                  Voltar à média {daSigla(local)}
                </button>
              )}
            </div>

            <a className="previa" href="#sistema">
              <span className="previa-numeros" aria-live="polite">
                {conta === 0 ? (
                  <>Informe o valor da conta para ver o sistema</>
                ) : semSistema ? (
                  <>Essa conta já está perto do mínimo que a distribuidora cobra</>
                ) : (
                  <>
                    <strong>{textoDosPaineis}</strong>
                    <span>economia de {formatarReais(s.economiaMensal)} por mês</span>
                  </>
                )}
              </span>
              <span className="previa-botao">Ver o sistema</span>
            </a>
          </form>
        </div>

        <div className="passo" id="sistema" data-pose="1">
          <div className="cartao" data-entra>
            <h2>O sistema da sua casa</h2>
            {semSistema ? (
              <p className="apoio">
                Com essa conta você já paga perto do mínimo que a distribuidora cobra ({CONSUMO_MINIMO[ligacao]} kWh por
                mês na ligação {nomeDaLigacao}). Energia solar não reduziria esse valor.
              </p>
            ) : (
              <>
                <p className="apoio">
                  Sua casa consome cerca de {formatarNumero(s.consumo)} kWh por mês. Para cobrir isso {noEstado(local)}:
                </p>
                <dl className="medidas">
                  <div className="medida-destaque">
                    <dt>Painéis de {PREMISSAS.potenciaDoPainel} W</dt>
                    <dd>{s.paineis}</dd>
                  </div>
                  <div>
                    <dt>Potência</dt>
                    <dd>
                      {formatarNumero(s.potencia, 2)} <small>kWp</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Área de telhado</dt>
                    <dd>
                      {formatarNumero(s.area)} <small>m²</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Geração por mês</dt>
                    <dd>
                      {formatarNumero(s.geracao)} <small>kWh</small>
                    </dd>
                  </div>
                </dl>
                <div className="cobertura">
                  <p>
                    <span>Do seu consumo, os painéis cobrem</span>
                    <strong>{Math.min(99, Math.round(s.cobertura * 100))}%</strong>
                  </p>
                  <div className="cobertura-trilho" aria-hidden="true">
                    <i style={{ width: `${s.cobertura * 100}%` }} />
                  </div>
                  <p className="nota">
                    O resto é o consumo mínimo de {CONSUMO_MINIMO[ligacao]} kWh, que a distribuidora cobra de qualquer
                    jeito.
                  </p>
                </div>
                {passaDoTelhado && (
                  <p className="aviso">
                    A casa do desenho mostra {CAPACIDADE_DO_TELHADO} painéis, o que cabe no telhado dela. Os outros{' '}
                    {s.paineis - CAPACIDADE_DO_TELHADO} iriam para uma segunda cobertura ou para o solo.
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <div className="passo" id="dia-de-sol" data-pose="2">
          <div className="cartao" data-entra>
            <h2>Um dia inteiro de sol</h2>
            <p className="apoio">
              Continue rolando: o sol cruza o céu e a geração acompanha. Ao meio-dia os painéis produzem o máximo.
            </p>
            <div className="dia" aria-hidden="true">
              {Array.from({ length: 13 }, (_, i) => {
                const fracao = i / 12
                const forca = Math.sin(Math.PI * (0.06 + 0.88 * fracao))
                return (
                  <span key={i} className={Math.abs(fracao - hora) < 0.045 ? 'dia-agora' : undefined}>
                    <i style={{ height: `${12 + forca * 88}%` }} />
                    {i % 3 === 0 && <b>{6 + i}h</b>}
                  </span>
                )
              })}
            </div>
            <ul className="legenda">
              <li className="legenda-casa">Energia descendo do telhado para o inversor</li>
              <li className="legenda-rede">Sobra seguindo para a rede da rua, que volta como crédito à noite</li>
            </ul>
          </div>
        </div>

        <div className="passo" id="economia" data-pose="3">
          <div className="cartao" data-entra>
            <h2>Quanto fica no seu bolso</h2>
            <div className="barras">
              <div className="barra">
                <div className="barra-trilho">
                  <strong>{formatarReais(conta)}</strong>
                  <div className="barra-cheia barra-hoje" style={{ height: '100%' }} />
                </div>
                <span>Conta hoje</span>
              </div>
              <div className="barra">
                <div className="barra-trilho">
                  <strong>{formatarReais(s.contaNova)}</strong>
                  <div className="barra-cheia barra-nova" style={{ height: `${Math.max(4, (1 - s.reducao) * 100)}%` }} />
                </div>
                <span>Conta com solar</span>
              </div>
              <p className="economia">
                <span>Você economiza</span>
                <strong>{formatarReais(s.economiaMensal)}</strong>
                <span>por mês, {formatarNumero(s.reducao * 100)}% da conta</span>
              </p>
            </div>
            {!semSistema && (
              <dl className="medidas">
                <div>
                  <dt>Economia no primeiro ano</dt>
                  <dd>{formatarReais(s.economiaMensal * 12)}</dd>
                </div>
                <div>
                  <dt>CO₂ evitado por ano</dt>
                  <dd>
                    {formatarNumero(s.co2PorAno, 1)} <small>t</small>
                  </dd>
                </div>
              </dl>
            )}
            <p className="nota">
              A conta não zera: sobram o consumo mínimo e a taxa de uso da rede, que a distribuidora continua cobrando.
            </p>
          </div>
        </div>

        {!semSistema && (
          <div className="passo" id="em-25-anos" data-pose="4">
            <div className="cartao" data-entra>
              <h2>O que você gasta com energia em {PREMISSAS.vidaUtil} anos</h2>
              <Projecao pontos={pontos} retorno={s.retorno} />
              <ul className="totais">
                <li className="total-sem">
                  <span>Sem painéis</span>
                  <strong>{formatarReaisCurto(fim.semSolar)}</strong>
                </li>
                <li className="total-com">
                  <span>Com painéis, já com o investimento</span>
                  <strong>{formatarReaisCurto(fim.comSolar)}</strong>
                </li>
                <li className="total-ganho">
                  <span>Diferença a seu favor</span>
                  <strong>{formatarReaisCurto(diferencaEmVidaUtil)}</strong>
                </li>
              </ul>
              <p className="nota">
                Considera a tarifa subindo {formatarNumero(PREMISSAS.reajusteDaTarifa * 100)}% ao ano e os painéis
                perdendo {formatarNumero(PREMISSAS.degradacao * 100, 1)}% de geração por ano. Se a tarifa subir menos, a
                diferença diminui.
              </p>
            </div>
          </div>
        )}

        {!semSistema && (
          <div className="passo" id="pagamento" data-pose="5">
            <div className="cartao" data-entra>
              <h2>À vista ou parcelado</h2>
              <fieldset className="campo">
                <legend>Como você prefere pagar</legend>
                <div className="opcoes opcoes-quatro">
                  {[0, ...PREMISSAS.prazos].map((meses) => (
                    <label key={meses}>
                      <input type="radio" name="prazo" value={meses} checked={prazo === meses} onChange={() => setPrazo(meses)} />
                      <span>{meses ? `${meses} vezes` : 'À vista'}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {prazo ? (
                <>
                  <dl className="medidas">
                    <div className="medida-destaque">
                      <dt>Parcela</dt>
                      <dd>{formatarReais(parcela)}</dd>
                    </div>
                    <div>
                      <dt>Economia na conta</dt>
                      <dd>{formatarReais(s.economiaMensal)}</dd>
                    </div>
                  </dl>
                  <p className="apoio">
                    {diferenca > 0
                      ? `Durante ${prazo} meses você desembolsa ${formatarReais(diferenca)} a mais por mês do que hoje. Depois, a economia fica inteira com você.`
                      : `A parcela é ${formatarReais(-diferenca)} menor do que a economia: sobra dinheiro desde o primeiro mês.`}
                  </p>
                  <p className="nota">
                    Simulação com juros de {formatarNumero(PREMISSAS.jurosAoMes * 100, 2)}% ao mês e parcelas fixas. A
                    taxa real depende do banco e da análise de crédito.
                  </p>
                </>
              ) : (
                <>
                  <dl className="medidas">
                    <div className="medida-destaque">
                      <dt>Investimento estimado</dt>
                      <dd>{formatarReais(s.investimento)}</dd>
                    </div>
                    <div>
                      <dt>O sistema se paga em</dt>
                      <dd className="medida-texto">{formatarRetorno(s.retorno)}</dd>
                    </div>
                  </dl>
                  <ul className="incluso">
                    <li>Painéis, inversor e estrutura</li>
                    <li>Projeto e instalação</li>
                    <li>Ligação na distribuidora</li>
                    <li>Aplicativo de monitoramento</li>
                  </ul>
                </>
              )}
            </div>
          </div>
        )}

        <div className="passo" id="orcamento" data-pose="6">
          <div className="cartao cartao-orcamento" data-entra>
            <h2>Receba o orçamento desta simulação</h2>
            <p className="apoio">
              A {EMPRESA.nome} recebe os números que você acabou de ver e responde com o projeto e o preço fechado.
            </p>
            <ul className="resumo">
              <li>
                <span>Conta de luz</span>
                <strong>{formatarReais(conta)}</strong>
              </li>
              <li>
                <span>Sistema</span>
                <strong>{semSistema ? 'Sem indicação de painéis' : textoDosPaineis}</strong>
              </li>
              {!semSistema && (
                <li>
                  <span>Economia</span>
                  <strong>{formatarReais(s.economiaMensal)} por mês</strong>
                </li>
              )}
            </ul>
            <form className="ficha" onSubmit={(evento) => evento.preventDefault()}>
              <div className="campo">
                <label htmlFor="nome">Seu nome (opcional)</label>
                <input id="nome" type="text" autoComplete="given-name" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
              </div>
              <a className="botao botao-whatsapp botao-largo" href={linkDoWhatsapp} target="_blank" rel="noopener noreferrer">
                Pedir orçamento pelo WhatsApp
              </a>
            </form>
            <p className="nota">Abre uma conversa já com a simulação escrita. Você confere a mensagem antes de enviar.</p>
          </div>
        </div>
      </div>

      <div className={`resumo-fixo${mostrarResumo ? ' resumo-fixo-visivel' : ''}`} inert={!mostrarResumo}>
        <p>
          <strong>{textoDosPaineis}</strong>
          <span>{formatarReais(s.economiaMensal)} a menos por mês</span>
        </p>
        <a className="botao botao-pequeno" href="#orcamento">
          Pedir orçamento
        </a>
      </div>
    </section>
  )
}
