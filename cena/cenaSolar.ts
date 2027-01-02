import gsap from 'gsap'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/* A cena do simulador: uma casa num terreno de verdade, com calçada, rua, vizinhos e rede elétrica.
   Os painéis entram conforme o cálculo; o sol cruza o céu, as sombras giram, as janelas acendem ao entardecer
   e a energia desce do telhado ao inversor e, quando sobra, segue para o poste da rua.
   A casa, o painel, o poste, o jardim, os carros e as vizinhas são modelados no Blender (scripts/modelos.py) e
   chegam num arquivo só, depois que a página abriu; o chão, o céu, os fios e tudo o que se mexe ficam aqui. */

export interface CenaSolar {
  /** Mostra esta quantidade de painéis no telhado (até o que cabe). */
  definirPaineis: (quantidade: number) => void
  /** Hora do dia, de 0 (nascer do sol) a 1 (pôr do sol). */
  definirHora: (hora: number) => void
  /** Ângulo da câmera para cada passo do simulador (0 é a abertura). */
  definirPose: (indice: number) => void
  destruir: () => void
}

/** Quantos painéis cabem no telhado: 9 colunas e 2 fileiras em cada água. */
export const CAPACIDADE_DO_TELHADO = 36
/** Acima desta altura do sol (0 a 1) a casa gera mais do que usa e manda a sobra para a rede. */
export const SOL_DE_SOBRA = 0.6

const RAIO_DO_ENQUADRAMENTO = 11.5
/** Em tela larga os cartões cobrem a esquerda: a casa é desenhada mais à direita, no espaço que sobra. */
const TELA_LARGA = 900
const PARTE_LIVRE = 0.58

/** De onde a câmera olha em cada passo: giro em volta da casa, altura e distância (1 = enquadramento justo). */
const POSES = [
  { giro: -0.62, altura: 0.17, zoom: 1.02 },
  { giro: 0.3, altura: 0.7, zoom: 0.84 },
  { giro: -0.2, altura: 0.22, zoom: 1.2 },
  { giro: -1.05, altura: 0.3, zoom: 0.9 },
  { giro: 0.12, altura: 0.5, zoom: 1.28 },
  { giro: 0.55, altura: 0.34, zoom: 1 },
  { giro: 0.95, altura: 0.15, zoom: 1.08 },
]
const PAREDE = 2.9
const LARGURA = 10.2
const FUNDO = 7.5
const FRENTE = FUNDO / 2
const SUBIDA = 1.5
const MEIA_AGUA = 3.95
const COLUNAS = 9
/** O poste fica fora da cerca, ao lado da casa: na abertura em tela larga ele aparece à direita do título e da ficha. */
const POSTE_Z = 3
/** As peças da cena, modeladas no Blender por scripts/modelos.py. Em subpasta (GitHub Pages) o endereço leva o prefixo. */
export const ENDERECO_DOS_MODELOS = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/modelos/cena.glb`

const material = (cor: number, aspereza = 0.8, metal = 0) =>
  new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza, metalness: metal })

const suave = (valor: number, de: number, ate: number) => THREE.MathUtils.smoothstep(valor, de, ate)

/** Textura das células de um painel: grade clara sobre azul escuro. */
function texturaDoPainel(): THREE.CanvasTexture {
  const tela = document.createElement('canvas')
  tela.width = 192
  tela.height = 320
  const ctx = tela.getContext('2d')!
  ctx.fillStyle = '#0c2347'
  ctx.fillRect(0, 0, tela.width, tela.height)
  ctx.strokeStyle = '#6f9be0'
  ctx.lineWidth = 2
  for (let coluna = 0; coluna <= 6; coluna++) {
    const x = (coluna / 6) * tela.width
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, tela.height)
    ctx.stroke()
  }
  for (let linha = 0; linha <= 10; linha++) {
    const y = (linha / 10) * tela.height
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(tela.width, y)
    ctx.stroke()
  }
  const textura = new THREE.CanvasTexture(tela)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.anisotropy = 4
  return textura
}

export function criarCenaSolar(canvas: HTMLCanvasElement, menosMovimento: boolean): CenaSolar {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderizador.shadowMap.enabled = true
  renderizador.shadowMap.type = THREE.PCFShadowMap
  renderizador.toneMapping = THREE.ACESFilmicToneMapping
  renderizador.toneMappingExposure = 0.92

  const cena = new THREE.Scene()
  const neblina = new THREE.Fog(0xcfe8ff, 70, 260)
  cena.fog = neblina
  // Reflexos suaves nos vidros, nos painéis e nos carros
  const gerador = new THREE.PMREMGenerator(renderizador)
  cena.environment = gerador.fromScene(new RoomEnvironment(), 0.04).texture
  cena.environmentIntensity = 0.3
  gerador.dispose()

  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400)
  const alvo = new THREE.Vector3(1.6, 1.9, 1.2)

  const controles = new OrbitControls(camera, canvas)
  controles.target.copy(alvo)
  controles.enableZoom = false
  controles.enablePan = false
  controles.enableDamping = true
  controles.dampingFactor = 0.08
  controles.rotateSpeed = 0.6
  controles.minPolarAngle = 0.7
  controles.maxPolarAngle = 1.45
  // No celular, arrastar na vertical continua rolando a página
  canvas.style.touchAction = 'pan-y'

  // A câmera segue a pose do passo atual; quando a pessoa arrasta, ela manda, e a pose volta depois de um tempo
  let pose = POSES[0]
  const olhar = { ...POSES[0] }
  let distanciaBase = 30
  let naMao = false
  let soltouEm = -Infinity
  const desvio = new THREE.Vector3()
  const posicionarCamera = () => {
    const distancia = distanciaBase * olhar.zoom
    const plano = Math.cos(olhar.altura) * distancia
    camera.position.set(alvo.x + plano * Math.sin(olhar.giro), alvo.y + Math.sin(olhar.altura) * distancia, alvo.z + plano * Math.cos(olhar.giro))
    camera.lookAt(alvo)
  }
  const aoPegar = () => {
    naMao = true
  }
  const aoSoltar = () => {
    naMao = false
    soltouEm = performance.now()
  }
  controles.addEventListener('start', aoPegar)
  controles.addEventListener('end', aoSoltar)

  // ---------- Céu ----------
  const ceu = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { alto: { value: new THREE.Color(0x3f8fe6) }, baixo: { value: new THREE.Color(0xcfe8ff) } },
      vertexShader: 'varying float altura; void main() { altura = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform vec3 alto; uniform vec3 baixo; varying float altura; void main() { gl_FragColor = vec4(mix(baixo, alto, smoothstep(0.0, 0.45, altura)), 1.0); }',
    }),
  )
  cena.add(ceu)
  const uniformesDoCeu = (ceu.material as THREE.ShaderMaterial).uniforms

  const luzDoCeu = new THREE.HemisphereLight(0xdcecff, 0x5f7f4a, 0.9)
  cena.add(luzDoCeu)
  const luzDoSol = new THREE.DirectionalLight(0xfff1d6, 2.6)
  luzDoSol.castShadow = true
  luzDoSol.shadow.mapSize.set(2048, 2048)
  luzDoSol.shadow.camera.left = -26
  luzDoSol.shadow.camera.right = 26
  luzDoSol.shadow.camera.top = 26
  luzDoSol.shadow.camera.bottom = -26
  luzDoSol.shadow.camera.far = 140
  luzDoSol.shadow.bias = -0.0012
  luzDoSol.shadow.normalBias = 0.03
  cena.add(luzDoSol, luzDoSol.target)

  const mundo = new THREE.Group()
  cena.add(mundo)

  const por = (geometria: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, pai: THREE.Object3D = mundo) => {
    const malha = new THREE.Mesh(geometria, mat)
    malha.position.set(x, y, z)
    malha.castShadow = true
    malha.receiveShadow = true
    pai.add(malha)
    return malha
  }
  const caixa = (l: number, a: number, f: number, mat: THREE.Material, x: number, y: number, z: number, pai?: THREE.Object3D) =>
    por(new THREE.BoxGeometry(l, a, f), mat, x, y, z, pai)

  // ---------- Terreno, calçada e rua ----------
  const grama = material(0x5d9644, 1)
  const gramaClara = material(0x68a44b, 1)
  const concreto = material(0xcfd2d4, 0.95)
  const asfalto = material(0x3a3d44, 0.95)

  const chao = por(new THREE.PlaneGeometry(600, 600), grama, 0, 0, 0)
  chao.rotation.x = -Math.PI / 2
  chao.castShadow = false
  // Faixas do corte de grama no terreno da casa
  for (let faixa = 0; faixa < 7; faixa++) {
    const tira = por(new THREE.PlaneGeometry(1.9, 19), gramaClara, -12.05 + faixa * 3.8, 0.01, -0.5)
    tira.rotation.x = -Math.PI / 2
    tira.castShadow = false
  }
  caixa(600, 0.16, 1.7, concreto, 0, 0.08, 9.85).castShadow = false
  caixa(600, 0.16, 1.7, concreto, 0, 0.08, 18.45).castShadow = false
  caixa(600, 0.04, 6.9, asfalto, 0, 0.02, 14.15).castShadow = false
  const faixaDaRua = material(0xf2efe4, 0.9)
  for (let x = -90; x <= 90; x += 5) caixa(2.2, 0.012, 0.16, faixaDaRua, x, 0.047, 14.15).castShadow = false

  // Entrada da garagem e caminho até a porta
  caixa(4.4, 0.08, 5.7, concreto, 7.2, 0.04, 6.2).castShadow = false
  const lajota = material(0xe2dccf, 0.9)
  for (let z = 4.7; z < 8.9; z += 1.05) caixa(1.5, 0.07, 0.85, lajota, 0.85, 0.035, z).castShadow = false

  // ---------- O que muda com o simulador e com a hora do dia ----------
  // Estes materiais são sempre os da cena, venham as peças do arquivo de modelos ou das formas simples:
  // é por eles que as janelas acendem, o inversor pisca e as células brilham
  const vidro = new THREE.MeshStandardMaterial({
    color: 0x86b9dc,
    roughness: 0.06,
    metalness: 0.35,
    emissive: 0xffc27a,
    emissiveIntensity: 0,
  })
  const celula = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.6, emissive: 0x7fbcff, emissiveIntensity: 0 })
  const led = new THREE.MeshStandardMaterial({ color: 0x1fd38a, emissive: 0x1fd38a, emissiveIntensity: 0.2 })
  const lampada = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd58a, emissiveIntensity: 0 })

  // As duas águas do telhado: os painéis são filhos delas e herdam a inclinação
  const inclinacao = Math.atan2(SUBIDA, MEIA_AGUA)
  const aguas = [1, -1].map((lado) => {
    const grupo = new THREE.Group()
    grupo.position.set(0, PAREDE + 0.9, lado * 1.975)
    grupo.rotation.x = lado * inclinacao
    mundo.add(grupo)
    return grupo
  })

  // A ordem em que os painéis entram: do meio para as pontas, primeiro na água da frente
  const ordemDasColunas = Array.from({ length: COLUNAS }, (_, i) => i).sort(
    (a, b) => Math.abs(a - (COLUNAS - 1) / 2) - Math.abs(b - (COLUNAS - 1) / 2),
  )
  const paineis: THREE.Object3D[] = []
  const criarPaineis = (novoPainel: () => THREE.Object3D) => {
    for (const grupoDaAgua of aguas) {
      for (const fileira of [0.95, -0.95]) {
        for (const coluna of ordemDasColunas) {
          const painel = novoPainel()
          painel.position.set((coluna - (COLUNAS - 1) / 2) * 1.12, 0.12, fileira)
          painel.visible = false
          grupoDaAgua.add(painel)
          paineis.push(painel)
        }
      }
    }
  }

  // Enquanto as peças não chegam, a cena guarda o pedido e atende assim que o telhado existir
  let montada = false
  let pedidos = 0
  let mostrados = 0
  const definirPaineis = (quantidade: number) => {
    pedidos = quantidade
    if (!montada) return
    const novos = Math.max(0, Math.min(CAPACIDADE_DO_TELHADO, Math.round(quantidade)))
    if (novos === mostrados) return
    paineis.forEach((painel, indice) => {
      const deveAparecer = indice < novos
      const aparecia = indice < mostrados
      if (deveAparecer === aparecia) return
      gsap.killTweensOf([painel.position, painel.scale])
      if (menosMovimento) {
        painel.visible = deveAparecer
        painel.position.y = 0.12
        painel.scale.setScalar(1)
        return
      }
      if (deveAparecer) {
        // Cada painel desce e assenta no telhado, um depois do outro
        const atraso = (indice - Math.min(mostrados, novos)) * 0.045
        painel.visible = true
        painel.scale.setScalar(1)
        gsap.fromTo(painel.position, { y: 1.6 }, { y: 0.12, duration: 0.55, delay: atraso, ease: 'power3.out' })
        gsap.fromTo(painel.scale, { x: 0.6, y: 0.6, z: 0.6 }, { x: 1, y: 1, z: 1, duration: 0.55, delay: atraso, ease: 'power3.out' })
      } else {
        gsap.to(painel.scale, {
          x: 0.6,
          y: 0.6,
          z: 0.6,
          duration: 0.2,
          ease: 'power2.out',
          onComplete: () => {
            painel.visible = false
          },
        })
      }
    })
    mostrados = novos
  }

  // ---------- Rede da rua e caminho da energia ----------
  const fio = material(0x1c1f24, 0.6)
  // Os cabos da rua têm material próprio: na abertura em tela larga eles somem (ver o laço de desenho)
  const fioDaRua = material(0x1c1f24, 0.6)
  fioDaRua.transparent = true
  const cabosDaRua = [-0.9, 0, 0.9].map((z) => {
    const cabo = por(new THREE.CylinderGeometry(0.025, 0.025, 200, 5), fioDaRua, -114.4, 7.02, POSTE_Z + z)
    cabo.rotation.z = Math.PI / 2
    cabo.castShadow = false
    return cabo
  })
  // Ramal: do poste até o medidor, na lateral da casa
  const ramal = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-LARGURA / 2 - 0.1, 1.75, 2.15),
    new THREE.Vector3(-LARGURA / 2 - 0.12, 2.75, 2.15),
    new THREE.Vector3(-9.6, 4.5, POSTE_Z - 0.6),
    new THREE.Vector3(-14.4, 6.85, POSTE_Z),
  ])
  por(new THREE.TubeGeometry(ramal, 32, 0.03, 5), fio, 0, 0, 0).castShadow = false
  // Descida: do telhado até o inversor
  const descida = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-LARGURA / 2 - 0.12, PAREDE + 0.35, 3.2),
    new THREE.Vector3(-LARGURA / 2 - 0.12, PAREDE - 0.2, 2.9),
    new THREE.Vector3(-LARGURA / 2 - 0.12, 1.9, 2.9),
  ])

  const brilho = new THREE.MeshBasicMaterial({ color: 0xffd84a })
  const brilhoDaRede = new THREE.MeshBasicMaterial({ color: 0x4fe3a1 })
  const criarGotas = (quantas: number, mat: THREE.Material) =>
    Array.from({ length: quantas }, () => {
      const gota = por(new THREE.SphereGeometry(0.085, 10, 8), mat, 0, 0, 0)
      gota.castShadow = false
      return gota
    })
  const gotasDaDescida = criarGotas(3, brilho)
  const gotasDoRamal = criarGotas(7, brilhoDaRede)

  const luzDaVaranda = new THREE.PointLight(0xffc27a, 0, 9, 1.6)
  luzDaVaranda.position.set(0.85, 2.3, FRENTE + 0.9)
  mundo.add(luzDaVaranda)

  // O que se mexe sozinho: as copas das árvores e os carros que passam na rua
  const balancam: { objeto: THREE.Object3D; fase: number }[] = []
  const passando: { objeto: THREE.Object3D; pista: number; sentido: number; defasagem: number }[] = []
  const porCarros = (carro: (cor: number) => THREE.Object3D) => {
    const parado = carro(0xe9edf2)
    parado.position.set(7.2, 0.04, 6.4)
    parado.rotation.y = Math.PI / 2
    passando.push({ objeto: carro(0xc8452f), pista: 12.5, sentido: 1, defasagem: 0 }, { objeto: carro(0x2f5d8a), pista: 15.8, sentido: -1, defasagem: 0.55 })
    passando.forEach((item) => {
      item.objeto.rotation.y = item.sentido > 0 ? 0 : Math.PI
      item.objeto.position.set(item.sentido * (item.defasagem ? 24 : -30), 0.04, item.pista)
    })
  }
  const TERRENO = {
    arvores: [
      [-9.6, -5.5, 1.25],
      [-11.2, 4.2, 0.95],
      [11.4, -6.5, 1.15],
      [4.2, -8, 0.9],
    ],
    moitas: [
      [-4.4, 4.5],
      [-2.9, 4.6],
      [-1.5, 4.5],
      [2.9, 4.7],
      [4.4, 4.7],
    ],
    // Posição, giro, cor da parede, cor do telhado e se tem árvore no quintal
    vizinhas: [
      [-25.5, -0.5, 0, 0xe9e3d6, 0x8d4f3c, true],
      [26.5, 0.5, 0, 0xdfe6ea, 0x4a5362, true],
      [-20, 27.5, Math.PI, 0xefe7da, 0x4a5362, false],
      [-1, 27.5, Math.PI, 0xdfe6ea, 0x8d4f3c, false],
      [18, 27.5, Math.PI, 0xf2ecdf, 0x6a4a3a, false],
      [38, 27.5, Math.PI, 0xe3e8ea, 0x4a5362, false],
    ],
    luminarias: [-24, 13.6, 41],
  } as const

  // ---------- As peças modeladas no Blender (scripts/modelos.py → public/modelos/cena.glb) ----------
  const montarModelos = (raiz: THREE.Object3D) => {
    const peca = (nome: string) => {
      const achada = raiz.getObjectByName(nome)
      if (!achada) throw new Error(`O arquivo de modelos veio sem a peça ${nome}`)
      return achada
    }
    // Confere tudo antes de pôr qualquer coisa na cena: se faltar peça, entram as formas simples
    const [casa, telhado, painel, poste, luminaria, arvoreA, arvoreB, sebes, moita, carro, vizinha] = [
      'Casa',
      'Telhado',
      'Painel',
      'Poste',
      'Luminaria',
      'ArvoreA',
      'ArvoreB',
      'Sebes',
      'Moita',
      'Carro',
      'Vizinha',
    ].map(peca)

    const daCena: Record<string, THREE.Material> = { Vidro: vidro, Led: led, Lampada: lampada, Celula: celula }
    raiz.traverse((objeto) => {
      if (!(objeto instanceof THREE.Mesh)) return
      objeto.castShadow = true
      objeto.receiveShadow = true
      const mat = objeto.material as THREE.MeshStandardMaterial
      if (mat.map) mat.map.anisotropy = 8
      if (mat.name === 'Celula' && mat.map) {
        celula.map = mat.map
        celula.emissiveMap = mat.map
      }
      if (daCena[mat.name]) objeto.material = daCena[mat.name]
    })

    const usar = (modelo: THREE.Object3D, x: number, z: number, pai: THREE.Object3D = mundo) => {
      const copia = modelo.clone()
      copia.position.set(x, 0, z)
      pai.add(copia)
      return copia
    }
    // Cada cópia que muda de cor ganha o seu material; as outras dividem o do modelo
    const pintar = (objeto: THREE.Object3D, cores: Record<string, number>) =>
      objeto.traverse((filho) => {
        if (!(filho instanceof THREE.Mesh)) return
        const cor = cores[(filho.material as THREE.Material).name]
        if (cor === undefined) return
        filho.material = (filho.material as THREE.MeshStandardMaterial).clone()
        filho.material.color.setHex(cor)
      })
    const arvore = (modelo: THREE.Object3D, x: number, z: number, escala: number, pai?: THREE.Object3D) => {
      const pe = usar(modelo, x, z, pai)
      pe.scale.setScalar(escala)
      pe.rotation.y = x * 1.7 + z
      const copa = pe.children.find((filho) => filho.name.endsWith('Copa'))
      if (copa) balancam.push({ objeto: copa, fase: x * 0.7 + z })
    }

    usar(casa, 0, 0)
    usar(telhado, 0, 0)
    criarPaineis(() => painel.clone())
    usar(poste, -14.4, POSTE_Z)
    usar(sebes, 0, 0)
    TERRENO.arvores.forEach(([x, z, escala], indice) => arvore(indice % 2 ? arvoreA : arvoreB, x, z, escala))
    TERRENO.moitas.forEach(([x, z], indice) => {
      const copia = usar(moita, x, z)
      copia.rotation.y = (indice % 3) * 0.35 - 0.35
      copia.scale.setScalar(0.92 + (indice % 2) * 0.14)
    })
    for (const [x, z, giro, corDaParede, corDoTelhado, comArvore] of TERRENO.vizinhas) {
      const copia = usar(vizinha, x, z)
      copia.rotation.y = giro
      pintar(copia, { VizinhaParede: corDaParede, VizinhaTelhado: corDoTelhado })
      if (comArvore) arvore(arvoreA, -6.5, 4.5, 0.9, copia)
    }
    for (const x of TERRENO.luminarias) usar(luminaria, x, 10.3)
    porCarros((cor) => {
      const copia = usar(carro, 0, 0)
      pintar(copia, { Lataria: cor })
      return copia
    })
  }

  // ---------- As mesmas peças em formas simples: só entram se o arquivo de modelos não carregar ----------
  const montarFormasSimples = () => {
    // Casa
    const parede = material(0xf6f2ea, 0.9)
    const madeira = material(0xa9744a, 0.7)
    const escuro = material(0x23272f, 0.6, 0.2)
    const base = material(0xbdb7ac, 0.95)

    caixa(LARGURA + 0.2, 0.3, FUNDO + 0.2, base, 0, 0.15, 0)
    caixa(LARGURA, PAREDE, FUNDO, parede, 0, PAREDE / 2 + 0.1, 0)
    // Pano de madeira na fachada, à direita da porta
    caixa(3.1, PAREDE - 0.2, 0.08, madeira, 3.5, PAREDE / 2 + 0.15, FRENTE + 0.04)

    const alturaDaEmpena = SUBIDA * (FUNDO / 2 / MEIA_AGUA)
    const triangulo = new THREE.Shape()
    triangulo.moveTo(-FUNDO / 2, 0)
    triangulo.lineTo(FUNDO / 2, 0)
    triangulo.lineTo(0, alturaDaEmpena)
    triangulo.closePath()
    for (const lado of [-1, 1]) {
      const empena = por(
        new THREE.ExtrudeGeometry(triangulo, { depth: 0.2, bevelEnabled: false }),
        parede,
        lado * (LARGURA / 2) - (lado > 0 ? 0.2 : 0),
        PAREDE + 0.1,
        0,
      )
      empena.rotation.y = Math.PI / 2
    }

    const janela = (x: number, y: number, z: number, largura: number, altura: number, deLado = false) => {
      const grupo = new THREE.Group()
      grupo.position.set(x, y, z)
      if (deLado) grupo.rotation.y = Math.PI / 2
      mundo.add(grupo)
      caixa(largura + 0.16, altura + 0.16, 0.1, escuro, 0, 0, 0, grupo)
      caixa(largura, altura, 0.12, vidro, 0, 0, 0.005, grupo)
      const montantes = Math.max(1, Math.round(largura / 0.9))
      for (let i = 1; i < montantes; i++) caixa(0.05, altura, 0.14, escuro, -largura / 2 + (i * largura) / montantes, 0, 0.005, grupo)
      caixa(largura + 0.3, 0.07, 0.24, base, 0, -altura / 2 - 0.11, 0.06, grupo)
    }
    janela(-3.1, 1.75, FRENTE, 2.7, 1.5)
    janela(3.5, 1.75, FRENTE + 0.06, 1.9, 1.3)
    janela(-LARGURA / 2, 1.75, 1.2, 1.8, 1.3, true)
    janela(-LARGURA / 2, 1.75, -1.6, 1.2, 1.3, true)
    janela(0, 1.75, -FRENTE, 2.2, 1.3)

    // Porta com vidro lateral, marquise e degrau
    caixa(1.1, 2.2, 0.1, madeira, 0.6, 1.3, FRENTE + 0.03)
    caixa(0.45, 2.2, 0.1, vidro, 1.45, 1.3, FRENTE + 0.03)
    caixa(1.8, 2.34, 0.06, escuro, 0.85, 1.3, FRENTE)
    caixa(0.05, 0.5, 0.08, escuro, 0.98, 1.3, FRENTE + 0.1)
    caixa(3.2, 0.14, 1.7, escuro, 0.85, 2.62, FRENTE + 0.85)
    for (const x of [-0.6, 2.3]) caixa(0.1, 2.4, 0.1, escuro, x, 1.35, FRENTE + 1.55)
    caixa(3.2, 0.2, 1.7, base, 0.85, 0.1, FRENTE + 0.85)

    // Garagem de laje plana, colada à casa
    const garagem = new THREE.Group()
    garagem.position.set(LARGURA / 2 + 2.1, 0, 0.9)
    mundo.add(garagem)
    caixa(4.2, 2.8, 4.9, parede, 0, 1.4, 0, garagem)
    caixa(4.5, 0.22, 5.2, escuro, 0, 2.9, 0, garagem)
    const portao = material(0x4a505c, 0.5, 0.4)
    caixa(3.3, 2.2, 0.08, portao, 0, 1.15, 2.46, garagem)
    for (let i = 1; i < 5; i++) caixa(3.3, 0.03, 0.1, escuro, 0, i * 0.44 + 0.05, 2.47, garagem)

    // Telhado
    const agua = Math.hypot(SUBIDA, MEIA_AGUA)
    const telha = material(0x3b414d, 0.7, 0.1)
    aguas.forEach((grupo, indice) => {
      const lado = indice === 0 ? 1 : -1
      caixa(LARGURA + 0.9, 0.16, agua + 0.5, telha, 0, 0, 0, grupo)
      // Beiral branco e calha
      caixa(LARGURA + 0.9, 0.22, 0.06, parede, 0, -0.08, lado * (agua / 2 + 0.25), grupo)
      caixa(LARGURA + 0.9, 0.1, 0.14, escuro, 0, -0.02, lado * (agua / 2 + 0.33), grupo)
    })
    caixa(LARGURA + 0.94, 0.14, 0.36, escuro, 0, PAREDE + 1.68, 0)

    // Painéis
    const mapa = texturaDoPainel()
    celula.map = mapa
    celula.emissiveMap = mapa
    const quadro = material(0xdfe5ec, 0.35, 0.8)
    const geometriaDoQuadro = new THREE.BoxGeometry(1.04, 0.05, 1.78)
    const geometriaDaCelula = new THREE.BoxGeometry(0.98, 0.03, 1.72)
    criarPaineis(() => {
      const painel = new THREE.Group()
      por(geometriaDoQuadro, quadro, 0, 0, 0, painel)
      por(geometriaDaCelula, celula, 0, 0.02, 0, painel)
      return painel
    })

    // Inversor, medidor, descida do telhado e poste da rua
    const inversor = new THREE.Group()
    inversor.position.set(-LARGURA / 2 - 0.1, 1.45, 2.9)
    mundo.add(inversor)
    caixa(0.2, 0.8, 0.6, material(0xf4f6f8, 0.4, 0.1), 0, 0, 0, inversor)
    caixa(0.03, 0.08, 0.3, led, -0.11, 0.2, 0, inversor)
    caixa(0.2, 0.55, 0.42, escuro, 0, -0.05, -0.75, inversor)
    por(new THREE.TubeGeometry(descida, 12, 0.035, 6), escuro, 0, 0, 0)

    const poste = new THREE.Group()
    poste.position.set(-14.4, 0, POSTE_Z)
    mundo.add(poste)
    const madeiraDoPoste = material(0x6b5644, 0.9)
    por(new THREE.CylinderGeometry(0.13, 0.17, 7.4, 10), madeiraDoPoste, 0, 3.7, 0, poste)
    caixa(2.2, 0.14, 0.14, madeiraDoPoste, 0, 6.9, 0, poste)

    // Jardim
    const copa = [material(0x3f8f4a, 0.9), material(0x4ea457, 0.9), material(0x347a41, 0.9)]
    const tronco = material(0x6e4f37, 0.9)
    const arvore = (x: number, z: number, escala: number, pai: THREE.Object3D = mundo) => {
      const pe = new THREE.Group()
      pe.position.set(x, 0, z)
      pe.scale.setScalar(escala)
      pai.add(pe)
      por(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 10), tronco, 0, 1.1, 0, pe)
      const folhagem = new THREE.Group()
      folhagem.position.y = 2.2
      pe.add(folhagem)
      const bolas: [number, number, number, number][] = [
        [0, 0.9, 0, 1.25],
        [0.75, 0.45, 0.2, 0.9],
        [-0.7, 0.5, -0.25, 0.95],
        [0.1, 0.4, -0.75, 0.85],
        [-0.1, 1.55, 0.15, 0.8],
      ]
      bolas.forEach(([bx, by, bz, raio], i) => por(new THREE.IcosahedronGeometry(raio, 2), copa[i % copa.length], bx, by, bz, folhagem))
      balancam.push({ objeto: folhagem, fase: x * 0.7 + z })
    }
    for (const [x, z, escala] of TERRENO.arvores) arvore(x, z, escala)

    // Cerca-viva nas divisas e canteiros na frente da casa
    const sebe = material(0x3c7f45, 0.95)
    caixa(0.9, 1.2, 19, sebe, -13.4, 0.6, -0.6)
    caixa(0.9, 1.2, 19, sebe, 13.4, 0.6, -0.6)
    caixa(27.7, 1.2, 0.9, sebe, 0, 0.6, -10.1)
    const arbusto = material(0x4b9552, 0.95)
    const flores = [material(0xff7a59, 0.7), material(0xffd166, 0.7), material(0xffffff, 0.7)]
    for (const [x, z] of TERRENO.moitas) {
      const moita = por(new THREE.IcosahedronGeometry(0.55, 2), arbusto, x, 0.4, z)
      moita.scale.set(1.2, 0.8, 1)
      for (let i = 0; i < 4; i++) {
        const flor = por(new THREE.SphereGeometry(0.08, 8, 6), flores[i % 3], x - 0.45 + i * 0.3, 0.78 + (i % 2) * 0.05, z + 0.25)
        flor.castShadow = false
      }
    }

    // Vizinhança
    for (const [x, z, giro, corDaParede, corDoTelhado, comArvore] of TERRENO.vizinhas) {
      const grupo = new THREE.Group()
      grupo.position.set(x, 0, z)
      grupo.rotation.y = giro
      mundo.add(grupo)
      const mat = material(corDaParede, 0.9)
      caixa(9, 2.9, 7, mat, 0, 1.45, 0, grupo)
      for (const lado of [1, -1]) {
        const placa = caixa(9.8, 0.16, 4.2, material(corDoTelhado, 0.8), 0, 3.55, lado * 1.85, grupo)
        placa.rotation.x = lado * 0.38
      }
      caixa(1, 2, 0.08, escuro, 1.2, 1, 3.52, grupo)
      caixa(2, 1.2, 0.08, vidro, -2, 1.7, 3.52, grupo)
      if (comArvore) arvore(-6.5, 4.5, 0.9, grupo)
    }

    // Postes de luz da rua, que acendem quando escurece
    for (const x of TERRENO.luminarias) {
      const luminaria = new THREE.Group()
      luminaria.position.set(x, 0, 10.3)
      mundo.add(luminaria)
      por(new THREE.CylinderGeometry(0.07, 0.09, 5, 8), escuro, 0, 2.5, 0, luminaria)
      caixa(0.1, 0.1, 1.5, escuro, 0, 4.95, 0.7, luminaria)
      caixa(0.34, 0.1, 0.6, lampada, 0, 4.88, 1.3, luminaria)
    }

    // Carros
    const pneu = material(0x17191d, 0.9)
    const vidroDoCarro = material(0x1e2a36, 0.1, 0.6)
    porCarros((cor) => {
      const grupo = new THREE.Group()
      mundo.add(grupo)
      const lataria = material(cor, 0.35, 0.5)
      caixa(4.1, 0.62, 1.76, lataria, 0, 0.62, 0, grupo)
      caixa(2.3, 0.52, 1.56, vidroDoCarro, -0.15, 1.16, 0, grupo)
      caixa(2.34, 0.06, 1.6, lataria, -0.15, 1.44, 0, grupo)
      for (const x of [-1.3, 1.3])
        for (const z of [-0.82, 0.82]) {
          const roda = por(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16), pneu, x, 0.34, z, grupo)
          roda.rotation.x = Math.PI / 2
        }
      caixa(0.06, 0.16, 1.4, lampada, 2.06, 0.7, 0, grupo)
      return grupo
    })
  }

  // O leitor dos modelos só é baixado aqui, depois que a página já abriu. O arquivo em si já vem a caminho:
  // o Palco pede ao navegador para adiantar o download, e este pedido aproveita o que já chegou.
  // A cena só aparece (data-pronta) com a casa montada, de um jeito ou de outro.
  let destruida = false
  import('three/addons/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(ENDERECO_DOS_MODELOS))
    .then((arquivo) => {
      if (!destruida) montarModelos(arquivo.scene)
    })
    .catch(() => {
      if (!destruida) montarFormasSimples()
    })
    .then(() => {
      if (destruida) return
      montada = true
      definirPaineis(pedidos)
    })

  // ---------- Horizonte: morros, nuvens e o disco do sol ----------
  const morro = material(0x4f8a52, 1)
  for (let i = 0; i < 14; i++) {
    const angulo = (i / 14) * Math.PI * 2 + 0.3
    const raio = 150 + (i % 3) * 22
    const colina = por(new THREE.SphereGeometry(30 + (i % 4) * 9, 20, 12), morro, Math.cos(angulo) * raio, -6, Math.sin(angulo) * raio)
    colina.scale.y = 0.26 + (i % 3) * 0.07
    colina.castShadow = false
    colina.receiveShadow = false
  }

  const brancoDaNuvem = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, fog: false, emissive: 0xffffff, emissiveIntensity: 0.25 })
  const nuvens: THREE.Group[] = []
  for (let i = 0; i < 7; i++) {
    const nuvem = new THREE.Group()
    const angulo = (i / 7) * Math.PI * 2
    nuvem.position.set(Math.cos(angulo) * 150, 34 + (i % 3) * 9, Math.sin(angulo) * 150 - 30)
    nuvem.scale.setScalar(1.6 + (i % 3) * 0.5)
    for (const [x, y, z, raio] of [[0, 0, 0, 5], [5.5, -0.6, 1, 3.8], [-5.2, -0.8, -1, 3.5], [1.5, 2.2, -0.5, 3.4], [9.5, -1.4, 0, 2.4]] as const) {
      const bola = por(new THREE.SphereGeometry(raio, 14, 10), brancoDaNuvem, x, y, z, nuvem)
      bola.scale.y = 0.72
      bola.castShadow = false
      bola.receiveShadow = false
    }
    cena.add(nuvem)
    nuvens.push(nuvem)
  }

  const telaDoHalo = document.createElement('canvas')
  telaDoHalo.width = telaDoHalo.height = 128
  const pincel = telaDoHalo.getContext('2d')!
  const degrade = pincel.createRadialGradient(64, 64, 0, 64, 64, 64)
  degrade.addColorStop(0, 'rgba(255, 244, 200, 1)')
  degrade.addColorStop(0.25, 'rgba(255, 214, 120, 0.55)')
  degrade.addColorStop(1, 'rgba(255, 200, 100, 0)')
  pincel.fillStyle = degrade
  pincel.fillRect(0, 0, 128, 128)
  const mapaDoHalo = new THREE.CanvasTexture(telaDoHalo)
  const disco = new THREE.Mesh(
    new THREE.SphereGeometry(6, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false, toneMapped: false }),
  )
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: mapaDoHalo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
  )
  halo.scale.setScalar(90)
  cena.add(disco, halo)

  // ---------- Sol ----------
  const cores = {
    solAlto: new THREE.Color(0xfff1d6),
    solBaixo: new THREE.Color(0xff9a52),
    ceuAltoDia: new THREE.Color(0x3f8fe6),
    ceuBaixoDia: new THREE.Color(0xcfe8ff),
    ceuAltoManha: new THREE.Color(0x7c97d6),
    ceuBaixoManha: new THREE.Color(0xffcfa6),
    ceuAltoTarde: new THREE.Color(0x5b5fae),
    ceuBaixoTarde: new THREE.Color(0xff9f70),
  }
  let altura = 1 // altura do sol no céu, de 0 a 1
  const definirHora = (hora: number) => {
    const fracao = THREE.MathUtils.clamp(hora, 0, 1)
    const angulo = Math.PI * (0.06 + 0.88 * fracao)
    altura = Math.sin(angulo)
    const claridade = suave(altura, 0.2, 0.75)
    // O sol nasce à direita de quem olha a casa, passa por trás dela e se põe à esquerda:
    // as sombras caem para a frente e o disco aparece no céu, atrás do telhado
    luzDoSol.position.set(Math.cos(angulo) * 60, 3 + altura * 40, -58)
    disco.position.copy(luzDoSol.position).setLength(235)
    halo.position.copy(disco.position)
    luzDoSol.intensity = 0.7 + altura * 2.2
    luzDoSol.color.copy(cores.solBaixo).lerp(cores.solAlto, claridade)
    luzDoCeu.intensity = 0.7 + altura * 0.45
    const manha = fracao < 0.5
    uniformesDoCeu.alto.value.copy(manha ? cores.ceuAltoManha : cores.ceuAltoTarde).lerp(cores.ceuAltoDia, claridade)
    uniformesDoCeu.baixo.value.copy(manha ? cores.ceuBaixoManha : cores.ceuBaixoTarde).lerp(cores.ceuBaixoDia, claridade)
    neblina.color.copy(uniformesDoCeu.baixo.value)
    // Com o sol baixo, a casa e a rua acendem
    const penumbra = 1 - claridade
    vidro.emissiveIntensity = penumbra * 0.9
    lampada.emissiveIntensity = penumbra * 2.2
    luzDaVaranda.intensity = penumbra * 14
  }
  definirHora(0.5)

  // ---------- Tamanho e laço de desenho ----------
  let telaLarga = false
  const ajustarTamanho = () => {
    const largura = canvas.clientWidth
    const alturaDaTela = canvas.clientHeight
    if (largura === 0 || alturaDaTela === 0) return
    renderizador.setSize(largura, alturaDaTela, false)
    camera.aspect = largura / alturaDaTela
    // A câmera se afasta até a casa e o jardim caberem, em tela larga ou estreita
    const vertical = THREE.MathUtils.degToRad(camera.fov)
    const larga = largura > TELA_LARGA
    telaLarga = larga
    if (larga) camera.setViewOffset(largura, alturaDaTela, -largura * (1 - PARTE_LIVRE) * 0.5, 0, largura, alturaDaTela)
    else camera.clearViewOffset()
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect * (larga ? PARTE_LIVRE : 1))
    distanciaBase = RAIO_DO_ENQUADRAMENTO / Math.sin(Math.min(vertical, horizontal) / 2)
    camera.updateProjectionMatrix()
    posicionarCamera()
  }
  const observadorDeTamanho = new ResizeObserver(ajustarTamanho)
  observadorDeTamanho.observe(canvas)
  ajustarTamanho()

  let naTela = true
  const observadorDeVisibilidade = new IntersectionObserver(([entrada]) => {
    naTela = entrada.isIntersecting
  })
  observadorDeVisibilidade.observe(canvas)

  let fluxo = 0
  let primeiroQuadro = true
  let anterior = performance.now() / 1000
  const desenhar = () => {
    if (!naTela || document.hidden) return
    const tempo = performance.now() / 1000
    const passo = Math.min(0.1, tempo - anterior)
    anterior = tempo

    if (naMao || performance.now() - soltouEm < 2600) {
      controles.update()
      desvio.copy(camera.position).sub(alvo)
      olhar.giro = Math.atan2(desvio.x, desvio.z)
      olhar.altura = Math.asin(THREE.MathUtils.clamp(desvio.y / desvio.length(), -1, 1))
      olhar.zoom = desvio.length() / distanciaBase
    } else {
      const quanto = menosMovimento ? 1 : 1 - Math.exp(-passo * 2.4)
      // O giro vai pelo caminho mais curto em volta da casa
      const caminho = Math.atan2(Math.sin(pose.giro - olhar.giro), Math.cos(pose.giro - olhar.giro))
      olhar.giro += caminho * quanto
      olhar.altura += (pose.altura - olhar.altura) * quanto
      olhar.zoom += (pose.zoom - olhar.zoom) * quanto
      posicionarCamera()
    }

    if (!menosMovimento) {
      for (const { objeto, fase } of balancam) {
        objeto.rotation.z = Math.sin(tempo * 0.9 + fase) * 0.035
        objeto.rotation.x = Math.cos(tempo * 0.7 + fase) * 0.025
      }
      for (const item of passando) {
        // Cada carro cruza a rua e volta a aparecer do outro lado depois de um tempo
        const volta = ((tempo * 0.045 + item.defasagem) % 1) * 2 - 1
        item.objeto.position.x = item.sentido * volta * 110
      }
      nuvens.forEach((nuvem, indice) => {
        nuvem.position.x += passo * (0.5 + (indice % 3) * 0.2)
        if (nuvem.position.x > 190) nuvem.position.x = -190
      })
    }

    // Na abertura em tela larga o título fica sobre o céu, à esquerda, na altura em que os cabos da rua cruzam a
    // tela: eles só aparecem quando a câmera sai dali, e o poste fica com o ramal da casa
    const fioVisivel = telaLarga && pose === POSES[0] ? 0 : 1
    fioDaRua.opacity = primeiroQuadro || menosMovimento ? fioVisivel : fioDaRua.opacity + (fioVisivel - fioDaRua.opacity) * (1 - Math.exp(-passo * 5))
    for (const cabo of cabosDaRua) cabo.visible = fioDaRua.opacity > 0.01
    primeiroQuadro = false

    // Sem painel ou sem sol, não desce energia; com sol de sobra, ela segue para a rede
    const gerando = mostrados > 0 ? altura : 0
    fluxo = (fluxo + passo * (0.2 + gerando * 0.7)) % 1
    const posicionar = (gotas: THREE.Mesh[], curva: THREE.Curve<THREE.Vector3>, ligado: boolean) =>
      gotas.forEach((gota, indice) => {
        gota.visible = ligado
        if (ligado) gota.position.copy(curva.getPointAt(menosMovimento ? (indice + 0.5) / gotas.length : (fluxo + indice / gotas.length) % 1))
      })
    posicionar(gotasDaDescida, descida, gerando > 0.12)
    posicionar(gotasDoRamal, ramal, gerando > SOL_DE_SOBRA)
    led.emissiveIntensity = 0.2 + gerando * 2
    celula.emissiveIntensity = gerando * 0.35

    renderizador.render(cena, camera)
    // Avisa a página de que a cena já tem o que mostrar, para ela surgir sem tranco
    if (montada && !canvas.dataset.pronta) canvas.dataset.pronta = 'sim'
  }
  renderizador.setAnimationLoop(desenhar)

  return {
    definirPaineis,
    definirHora,
    definirPose(indice) {
      pose = POSES[Math.max(0, Math.min(POSES.length - 1, indice))]
    },
    destruir() {
      destruida = true
      renderizador.setAnimationLoop(null)
      observadorDeTamanho.disconnect()
      observadorDeVisibilidade.disconnect()
      controles.removeEventListener('start', aoPegar)
      controles.removeEventListener('end', aoSoltar)
      controles.dispose()
      gsap.killTweensOf(paineis.flatMap((painel) => [painel.position, painel.scale]))
      cena.traverse((objeto) => {
        if (objeto instanceof THREE.Mesh) {
          objeto.geometry.dispose()
          for (const mat of [objeto.material].flat()) {
            // As texturas vêm do arquivo de modelos (ou do desenho das células, nas formas simples)
            ;(mat as THREE.MeshStandardMaterial).map?.dispose()
            mat.dispose()
          }
        }
      })
      mapaDoHalo.dispose()
      halo.material.dispose()
      cena.environment?.dispose()
      renderizador.dispose()
    },
  }
}
