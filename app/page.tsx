/* eslint-disable @next/next/no-img-element -- site exportado como arquivos estáticos, sem o otimizador de imagens */
import { Cabecalho } from '@/componentes/Cabecalho'
import { Marca } from '@/componentes/Marca'
import { Movimento } from '@/componentes/Movimento'
import { Simulador } from '@/componentes/Simulador'
import {
  CREDITOS,
  DEPOIMENTOS,
  DUVIDAS,
  EQUIPAMENTOS,
  ETAPAS,
  FOTO_DA_CHAMADA,
  FOTO_DA_EQUIPE,
  PROJETOS,
  REGIOES,
  REQUISITOS,
  fontes,
} from '@/lib/conteudo'
import { EMPRESA } from '@/lib/empresa'

const linkDoWhatsapp = `https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent(
  `Olá! Vim pelo site da ${EMPRESA.nome} e quero um orçamento de energia solar.`,
)}`

const Estrelas = () => (
  <svg className="estrelas" viewBox="0 0 100 20" role="img" aria-label="5 de 5 estrelas">
    {[0, 1, 2, 3, 4].map((i) => (
      <path key={i} transform={`translate(${i * 20} 0)`} d="m10 1.6 2.5 5.3 5.8.7-4.3 4 1.1 5.8L10 14.6l-5.1 2.8L6 11.6l-4.3-4 5.8-.7Z" />
    ))}
  </svg>
)

const SELOS = [
  { titulo: 'Engenheiro responsável', texto: 'Projeto assinado, com registro no CREA' },
  { titulo: 'Homologação incluída', texto: 'A papelada da distribuidora é por nossa conta' },
  { titulo: 'Equipe própria', texto: 'Instaladores treinados para trabalho em altura' },
  { titulo: 'Preço fechado', texto: 'O valor do contrato não muda depois da visita' },
]

export default function Pagina() {
  return (
    <>
      <Cabecalho />

      <main>
        <Simulador />

        <Movimento>
          <section className="selos" aria-label="Por que contratar">
            {SELOS.map((selo) => (
              <div key={selo.titulo} data-revela>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
                <p>
                  <strong>{selo.titulo}</strong>
                  {selo.texto}
                </p>
              </div>
            ))}
          </section>

          <section className="numeros" aria-label={`A ${EMPRESA.nome} em números`}>
            <p>
              <strong data-conta={EMPRESA.instalacoes}>{EMPRESA.instalacoes.toLocaleString('pt-BR')}</strong>
              telhados instalados desde {EMPRESA.desde}
            </p>
            <p>
              <strong>
                <span data-conta={EMPRESA.potenciaInstalada} data-casas="1">
                  {EMPRESA.potenciaInstalada.toLocaleString('pt-BR')}
                </span>{' '}
                MWp
              </strong>
              de potência em operação
            </p>
            <p>
              <strong>
                <span data-conta={EMPRESA.nota} data-casas="1">
                  {EMPRESA.nota.toLocaleString('pt-BR')}
                </span>{' '}
                de 5
              </strong>
              na média de {EMPRESA.avaliacoes} avaliações
            </p>
            <p>
              <strong>
                <span data-conta={EMPRESA.garantiaDosPaineis}>{EMPRESA.garantiaDosPaineis}</span> anos
              </strong>
              de garantia de geração
            </p>
          </section>

          <section className="secao" id="projetos">
            <div className="secao-topo">
              <h2>Telhados que já geram a própria energia</h2>
              <p className="apoio">
                Cada casa tem um telhado, uma sombra e um consumo. Por isso todo projeto começa com uma visita, e não
                com uma tabela.
              </p>
            </div>
            <div className="projetos">
              {PROJETOS.map((projeto) => (
                <figure className="projeto" key={projeto.local} data-revela>
                  <div className="projeto-foto">
                    <img
                      {...fontes(projeto.foto, projeto.proporcao, projeto.larguras, projeto.tamanho)}
                      alt={projeto.alt}
                      loading="lazy"
                      decoding="async"
                      data-paralaxe
                    />
                  </div>
                  <figcaption>
                    <strong>{projeto.local}</strong>
                    <ul>
                      <li>{projeto.paineis} painéis</li>
                      <li>{projeto.potencia}</li>
                      <li>{projeto.economia}</li>
                    </ul>
                    <small>Foto ilustrativa: @{projeto.autor}, Unsplash</small>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section className="secao requisitos" aria-labelledby="titulo-requisitos">
            <div className="secao-topo">
              <h2 id="titulo-requisitos">Energia solar combina com a sua casa?</h2>
              <p className="apoio">
                Na maioria das casas, sim. Estes quatro pontos mostram se vale pedir a visita técnica, que é gratuita.
              </p>
            </div>
            <ul>
              {REQUISITOS.map((item) => (
                <li key={item.titulo} data-revela>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  <strong>{item.titulo}</strong>
                  <span>{item.texto}</span>
                </li>
              ))}
            </ul>
            <p className="requisitos-nota">
              Mora em apartamento? Dá para gerar em outro endereço da mesma distribuidora e usar o crédito em casa.
              Pergunte no WhatsApp.
            </p>
          </section>

          <section className="secao processo" id="como-funciona">
            <div className="processo-foto" data-revela>
              <img
                {...fontes(FOTO_DA_EQUIPE.foto, FOTO_DA_EQUIPE.proporcao, FOTO_DA_EQUIPE.larguras, FOTO_DA_EQUIPE.tamanho)}
                alt={FOTO_DA_EQUIPE.alt}
                loading="lazy"
                decoding="async"
                data-paralaxe
              />
              <small>Foto ilustrativa: @{FOTO_DA_EQUIPE.autor}, Unsplash</small>
            </div>
            <div>
              <h2>Da visita à primeira conta menor</h2>
              <p className="apoio">
                São quatro etapas, em cerca de seis semanas. A {EMPRESA.nome} cuida de todas, inclusive da papelada com
                a distribuidora.
              </p>
              <ol className="etapas">
                {ETAPAS.map((etapa, indice) => (
                  <li key={etapa.titulo} data-revela>
                    <span className="etapa-numero">{indice + 1}</span>
                    <div>
                      <h3>{etapa.titulo}</h3>
                      <p className="etapa-prazo">{etapa.prazo}</p>
                      <p>{etapa.texto}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section className="secao creditos" id="creditos">
            <div className="secao-topo">
              <h2>Para onde vai a energia que sobra</h2>
              <p className="apoio">
                Você não precisa de bateria. A rede da distribuidora guarda a sobra para você, e a regra é a mesma no
                Brasil inteiro.
              </p>
            </div>
            <ol>
              {CREDITOS.map((momento, indice) => (
                <li key={momento.quando} data-revela>
                  <svg viewBox="0 0 48 48" aria-hidden="true">
                    {indice === 0 && (
                      <>
                        <circle cx="24" cy="24" r="9" />
                        <path d="M24 5v6M24 37v6M5 24h6M37 24h6M10.6 10.6l4.2 4.2M33.2 33.2l4.2 4.2M10.6 37.4l4.2-4.2M33.2 14.8l4.2-4.2" />
                      </>
                    )}
                    {indice === 1 && <path d="M34 28.5A14 14 0 0 1 19.5 14 11 11 0 0 1 20.8 8.5 16 16 0 1 0 39.5 27.2 11 11 0 0 1 34 28.5Z" />}
                    {indice === 2 && (
                      <>
                        <path d="M12 6h24v36l-6-4-6 4-6-4-6 4Z" />
                        <path d="M18 16h12M18 23h12M18 30h7" />
                      </>
                    )}
                  </svg>
                  <p className="creditos-quando">{momento.quando}</p>
                  <h3>{momento.titulo}</h3>
                  <p>{momento.texto}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="secao equipamentos" id="equipamentos">
            <div>
              <h2>O que vai no seu telhado</h2>
              <p className="apoio">Tudo o que aparece no orçamento, sem item escondido.</p>
              <ul className="kit">
                {EQUIPAMENTOS.map((item) => (
                  <li key={item.nome} data-revela>
                    <strong>{item.nome}</strong>
                    <span>{item.texto}</span>
                  </li>
                ))}
              </ul>
            </div>

            <figure className="telefone" data-revela>
              <div className="telefone-tela">
                <p className="telefone-topo">
                  <span>Hoje</span>
                  <span>14h20</span>
                </p>
                <p className="telefone-total">
                  <strong>18,6</strong> kWh gerados
                </p>
                <svg viewBox="0 0 240 96" preserveAspectRatio="none" aria-hidden="true">
                  <path
                    className="grafico-area"
                    d="M0 96V88C24 86 36 70 58 46S96 10 122 8s44 16 62 38 34 38 56 42v8Z"
                  />
                  <path className="grafico-linha" d="M0 88C24 86 36 70 58 46S96 10 122 8s44 16 62 38 34 38 56 42" />
                  <circle cx="150" cy="18" r="5" />
                </svg>
                <dl>
                  <div>
                    <dt>Agora</dt>
                    <dd>3,2 kW</dd>
                  </div>
                  <div>
                    <dt>Economia no mês</dt>
                    <dd>R$ 412</dd>
                  </div>
                </dl>
              </div>
              <figcaption>Tela de exemplo do aplicativo de monitoramento</figcaption>
            </figure>
          </section>

          <section className="secao" aria-labelledby="titulo-depoimentos">
            <div className="secao-topo">
              <h2 id="titulo-depoimentos">Quem já paga menos</h2>
            </div>
            <div className="depoimentos">
              {DEPOIMENTOS.map((depoimento) => (
                <figure key={depoimento.nome} data-revela>
                  <Estrelas />
                  <blockquote>{depoimento.texto}</blockquote>
                  <figcaption>
                    <span className="iniciais" aria-hidden="true">
                      {depoimento.nome[0]}
                    </span>
                    <span>
                      <strong>{depoimento.nome}</strong>
                      {depoimento.onde}, {depoimento.sistema}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section className="garantias" aria-labelledby="titulo-garantias">
            <h2 id="titulo-garantias">Garantia por escrito</h2>
            <dl>
              <div data-revela>
                <dt>{EMPRESA.garantiaDosPaineis} anos</dt>
                <dd>de geração nos painéis: se produzirem menos do que o prometido, o fabricante troca.</dd>
              </div>
              <div data-revela>
                <dt>{EMPRESA.garantiaDoInversor} anos</dt>
                <dd>no inversor, a peça que mais trabalha no sistema.</dd>
              </div>
              <div data-revela>
                <dt>{EMPRESA.garantiaDaInstalacao} anos</dt>
                <dd>na instalação: fixação, cabos e vedação do telhado.</dd>
              </div>
            </dl>
          </section>

          <section className="secao secao-duvidas" id="duvidas">
            <h2>O que perguntam antes de fechar</h2>
            <div className="duvidas">
              {DUVIDAS.map((duvida) => (
                <details key={duvida.pergunta} name="duvidas">
                  <summary>{duvida.pergunta}</summary>
                  <p>{duvida.resposta}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="atendimento" aria-labelledby="titulo-atendimento">
            <h2 id="titulo-atendimento">Onde a {EMPRESA.nome} instala</h2>
            <ul>
              {REGIOES.map((regiao) => (
                <li key={regiao}>{regiao}</li>
              ))}
            </ul>
            <p>Sua região não está na lista? Pergunte: atendemos até 80 km de {EMPRESA.cidade}.</p>
          </section>

          <section className="chamada">
            <img
              {...fontes(FOTO_DA_CHAMADA.foto, FOTO_DA_CHAMADA.proporcao, FOTO_DA_CHAMADA.larguras, FOTO_DA_CHAMADA.tamanho)}
              alt={FOTO_DA_CHAMADA.alt}
              loading="lazy"
              decoding="async"
            />
            <div>
              <h2>Sua conta de luz não precisa subir todo ano</h2>
              <p>A visita técnica é gratuita e o orçamento sai em até uma semana.</p>
              <div className="chamada-botoes">
                <a className="botao" href="#simular">
                  Refazer a simulação
                </a>
                <a className="botao botao-contorno" href={linkDoWhatsapp} target="_blank" rel="noopener noreferrer">
                  Falar no WhatsApp
                </a>
              </div>
              <small>Foto ilustrativa: @{FOTO_DA_CHAMADA.autor}, Unsplash</small>
            </div>
          </section>
        </Movimento>
      </main>

      <footer className="rodape">
        <div className="rodape-marca">
          <p className="marca">
            <Marca />
            {EMPRESA.nome}
          </p>
          <p>{EMPRESA.assinatura}</p>
        </div>
        <div>
          <h2>Atendimento</h2>
          <p>
            <a href={`tel:+${EMPRESA.whatsapp}`}>{EMPRESA.telefone}</a>
          </p>
          <p>
            <a href={`mailto:${EMPRESA.email}`}>{EMPRESA.email}</a>
          </p>
          <p>{EMPRESA.horario}</p>
        </div>
        <div>
          <h2>Endereço</h2>
          <p>{EMPRESA.endereco}</p>
          <p>CNPJ {EMPRESA.cnpj}</p>
          <p>{EMPRESA.crea}</p>
        </div>
        <nav aria-label="Rodapé">
          <h2>Site</h2>
          <a href="#simular">Simulador</a>
          <a href="#projetos">Projetos</a>
          <a href="#como-funciona">Como funciona</a>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        <p className="rodape-aviso">
          Site de demonstração. A empresa, os contatos, os números, os projetos e os depoimentos são fictícios, e as
          fotos são ilustrativas. Os resultados do simulador são estimativas e não valem como orçamento.
        </p>
      </footer>

      <a className="zap" href={linkDoWhatsapp} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 4a12 12 0 0 0-10.3 18.1L4 28l6.1-1.6A12 12 0 1 0 16 4Zm0 2.4a9.6 9.6 0 1 1-4.9 17.9l-.5-.3-3.2.8.9-3.1-.3-.5A9.6 9.6 0 0 1 16 6.4Z" />
          <path d="M12.4 10.6c-.4 0-.9.2-1.2.7-.5.7-.9 1.6-.6 3 .5 2.1 2.1 4.2 4.3 5.6 1.5.9 2.9 1.3 3.8 1.1.9-.2 1.8-.9 2-1.7.1-.4 0-.7-.3-.9l-2-1c-.3-.1-.6 0-.8.2l-.7.9c-.2.2-.4.2-.7.1-1.3-.6-2.4-1.6-3.1-2.9-.1-.2-.1-.5.1-.7l.6-.7c.2-.2.2-.5.1-.8l-.9-2.1c-.1-.3-.3-.4-.6-.4Z" />
        </svg>
      </a>
    </>
  )
}
