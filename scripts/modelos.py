"""Modelos 3D da cena do simulador, feitos no Blender e exportados num único GLB.

Como rodar (Blender 5.x, sem janela):
    blender -b --factory-startup -P scripts/modelos.py
    blender -b --factory-startup -P scripts/modelos.py -- --previa /pasta/das/imagens

Sai em public/modelos/cena.glb. O site carrega esse arquivo em cena/cenaSolar.ts e pega cada peça pelo nome
(Casa, Telhado, Painel, Poste, Luminaria, ArvoreA, ArvoreB, Sebes, Moita, Carro, Vizinha). Os materiais também
são pegos pelo nome (Vidro, Led, Lampada, Celula, Lataria, VizinhaParede, VizinhaTelhado): mude com cuidado.

Tudo aqui é escrito nas coordenadas do site (x para a direita, y para cima, z para a frente da casa) e só no
fim cada malha é girada para o Blender, que usa z para cima. As medidas batem com as de cena/cenaSolar.ts.
"""

import math
import os
import random
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'public', 'modelos', 'cena.glb')
OPCOES = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIA = OPCOES[OPCOES.index('--previa') + 1] if '--previa' in OPCOES else None

# As mesmas medidas da cena
PAREDE = 2.9
LARGURA = 10.2
FUNDO = 7.5
FRENTE = FUNDO / 2
SUBIDA = 1.5
MEIA_AGUA = 3.95
INCLINACAO = math.atan2(SUBIDA, MEIA_AGUA)

PARA_O_BLENDER = Matrix.Rotation(math.pi / 2, 4, 'X')
EIXO_X, EIXO_Y, EIXO_Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


def giro_x(angulo):
    return Matrix.Rotation(angulo, 4, 'X')


def giro_y(angulo):
    return Matrix.Rotation(angulo, 4, 'Y')


def giro_z(angulo):
    return Matrix.Rotation(angulo, 4, 'Z')


def mover(x, y, z):
    return Matrix.Translation((x, y, z))


def base_de(origem, u, v):
    """Matriz de um plano: u para a direita, v para cima e a normal (u x v) para fora."""
    m = Matrix((u, v, u.cross(v))).transposed().to_4x4()
    m.translation = origem
    return m


# ---------- Cores, imagens e materiais ----------

def _linear(canal):
    canal /= 255
    return canal / 12.92 if canal <= 0.04045 else ((canal + 0.055) / 1.055) ** 2.4


def cor(hexa):
    """Cor do site (0xrrggbb, sRGB) no espaço linear que o Blender e o glTF usam."""
    return Vector((_linear(hexa >> 16 & 255), _linear(hexa >> 8 & 255), _linear(hexa & 255)))


def rgb(hexa):
    return np.array([hexa >> 16 & 255, hexa >> 8 & 255, hexa & 255], dtype=np.float32) / 255


PASTA_DAS_IMAGENS = tempfile.mkdtemp(prefix='solvia-modelos-')


def imagem(nome, pontos):
    """Cria uma imagem PNG a partir de uma matriz (altura, largura, 3) em sRGB de 0 a 1; a linha 0 fica embaixo."""
    altura, largura, _ = pontos.shape
    img = bpy.data.images.new(nome, largura, altura, alpha=False)
    rgba = np.ones((altura, largura, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(pontos, 0, 1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = os.path.join(PASTA_DAS_IMAGENS, nome + '.png')
    img.file_format = 'PNG'
    img.save()
    return img


def material(nome, hexa, aspereza=0.8, metal=0.0, textura=None, cor_de_vertice=False):
    mat = bpy.data.materials.new(nome)
    mat.use_nodes = True
    nos = mat.node_tree.nodes
    bsdf = nos.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*cor(hexa), 1)
    bsdf.inputs['Roughness'].default_value = aspereza
    bsdf.inputs['Metallic'].default_value = metal
    if textura:
        no = nos.new('ShaderNodeTexImage')
        no.image = textura
        mat.node_tree.links.new(no.outputs['Color'], bsdf.inputs['Base Color'])
    if cor_de_vertice:
        no = nos.new('ShaderNodeVertexColor')
        no.layer_name = 'Cor'
        mat.node_tree.links.new(no.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def textura_do_painel():
    """Células de um painel de 60 células: azul escuro, cantos cortados, barramentos finos e grade clara."""
    lado = 64
    colunas, linhas = 6, 10
    pontos = np.empty((linhas * lado, colunas * lado, 3), dtype=np.float32)
    pontos[:] = rgb(0x7fa3dc)
    sorteio = random.Random(7)
    for linha in range(linhas):
        for coluna in range(colunas):
            tom = 1 + sorteio.uniform(-0.07, 0.07)
            celula = np.empty((lado, lado, 3), dtype=np.float32)
            # Um degradê leve, mais claro em cima, dá o brilho de vidro
            for y in range(lado):
                celula[y, :] = rgb(0x0c2347) * tom * (0.9 + 0.28 * y / lado)
            # Trilhas bem finas e três barramentos
            celula[::4, :] *= 1.12
            for x in (lado // 4, lado // 2, 3 * lado // 4):
                celula[:, x] = rgb(0x4f74b3)
            # Margem e cantos cortados deixam aparecer a grade
            celula[:2, :] = celula[-2:, :] = rgb(0x7fa3dc)
            celula[:, :2] = celula[:, -2:] = rgb(0x7fa3dc)
            for y in range(lado):
                for x in range(lado):
                    if min(x, lado - 1 - x) + min(y, lado - 1 - y) < 9:
                        celula[y, x] = rgb(0x7fa3dc)
            pontos[linha * lado:(linha + 1) * lado, coluna * lado:(coluna + 1) * lado] = celula
    return imagem('celulas', pontos)


TELHAS_POR_IMAGEM = 4


def textura_das_telhas():
    """Uma fiada de quatro telhas planas: cada uma com o seu tom, a junta escura e a sombra da fiada de cima."""
    lado, altura = 64, 128
    pontos = np.empty((altura, TELHAS_POR_IMAGEM * lado, 3), dtype=np.float32)
    sorteio = random.Random(3)
    grao = np.random.default_rng(3)
    for telha in range(TELHAS_POR_IMAGEM):
        tom = 1 + sorteio.uniform(-0.11, 0.11)
        bloco = np.empty((altura, lado, 3), dtype=np.float32)
        for y in range(altura):
            # y = 0 é a borda de baixo (a que aparece); em cima fica a sombra da fiada seguinte
            sombra = 1 - 0.38 * max(0.0, (y - altura * 0.78) / (altura * 0.22))
            brilho = 1.22 if y < 4 else 1
            bloco[y, :] = rgb(0x3b414d) * tom * sombra * brilho
        bloco *= 1 + grao.uniform(-0.035, 0.035, size=(altura, lado, 1)).astype(np.float32)
        bloco[:, :2] = rgb(0x1f2329)
        bloco[:, 2:3] *= 1.15
        pontos[:, telha * lado:(telha + 1) * lado] = bloco
    return imagem('telhas', pontos)


# ---------- Peças: cada uma vira um nó do GLB ----------

class Peca:
    """Junta várias formas numa malha só, com um material por forma."""

    def __init__(self, nome, pai=None, origem=(0, 0, 0), suave=False, uv=False, cores=False):
        self.nome = nome
        self.pai = pai
        self.origem = Vector(origem)
        self.suave = suave
        self.uv = uv
        self.cores = cores
        self.materiais = []
        self.bm = self._nova()

    def _nova(self):
        bm = bmesh.new()
        if self.uv:
            bm.loops.layers.uv.new('UV')
        if self.cores:
            bm.loops.layers.float_color.new('Cor')
        return bm

    def _indice(self, mat):
        if mat not in self.materiais:
            self.materiais.append(mat)
        return self.materiais.index(mat)

    def _juntar(self, bm, mat, matriz=None):
        if matriz is not None:
            bm.transform(matriz)
        indice = self._indice(mat)
        for face in bm.faces:
            face.material_index = indice
        malha = bpy.data.meshes.new('temporaria')
        bm.to_mesh(malha)
        bm.free()
        self.bm.from_mesh(malha)
        bpy.data.meshes.remove(malha)

    @staticmethod
    def _face(bm, vertices, para):
        """Cria a face com a frente virada para o lado de `para`."""
        face = bm.faces.new(vertices)
        face.normal_update()
        if face.normal.dot(para) < 0:
            face.normal_flip()
        return face

    # ----- Formas -----

    def caixa(self, l, a, f, mat, x=0.0, y=0.0, z=0.0, chanfro=0.012, seg=1, giro=None, base=None, uv=None):
        """Caixa com as arestas chanfradas. `uv` recebe a posição (já no lugar) e devolve (u, v)."""
        bm = self._nova()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(l, a, f), verts=bm.verts[:])
        chanfro = min(chanfro, 0.45 * min(l, a, f))
        if chanfro > 0:
            bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=chanfro, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES')
        matriz = mover(x, y, z)
        if giro is not None:
            matriz = matriz @ giro
        bm.transform(matriz)
        if uv:
            camada = bm.loops.layers.uv.active
            for face in bm.faces:
                for canto in face.loops:
                    canto[camada].uv = uv(canto.vert.co)
        self._juntar(bm, mat, base)

    def cilindro(self, raio_embaixo, raio_em_cima, altura, mat, x=0.0, y=0.0, z=0.0, lados=12, chanfro=0.0, giro=None, base=None):
        """Cilindro (ou cone cortado) em pé no eixo y."""
        bm = self._nova()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=lados, radius1=raio_embaixo, radius2=raio_em_cima, depth=altura, matrix=giro_x(-math.pi / 2))
        if chanfro > 0:
            bordas = {aresta for face in bm.faces if len(face.verts) == lados for aresta in face.edges}
            bmesh.ops.bevel(bm, geom=list(bordas), offset=chanfro, offset_type='OFFSET', segments=2, profile=0.5, affect='EDGES')
        matriz = mover(x, y, z)
        if giro is not None:
            matriz = matriz @ giro
        if base is not None:
            matriz = base @ matriz
        self._juntar(bm, mat, matriz)

    def tubo(self, pontos, raios, mat, lados=8, base=None):
        """Tubo que passa pelos pontos; `raios` é um número ou um raio por ponto."""
        pontos = [Vector(p) for p in pontos]
        if not isinstance(raios, (list, tuple)):
            raios = [raios] * len(pontos)
        bm = self._nova()
        aneis = []
        normal = None
        for i, ponto in enumerate(pontos):
            tangente = (pontos[min(i + 1, len(pontos) - 1)] - pontos[max(i - 1, 0)]).normalized()
            if normal is None:
                apoio = EIXO_X if abs(tangente.x) < 0.9 else EIXO_Y
                normal = tangente.cross(apoio).normalized()
            else:
                normal = (normal - tangente * normal.dot(tangente)).normalized()
            lateral = tangente.cross(normal)
            anel = []
            for k in range(lados):
                angulo = 2 * math.pi * k / lados
                anel.append(bm.verts.new(ponto + (normal * math.cos(angulo) + lateral * math.sin(angulo)) * raios[i]))
            aneis.append(anel)
        for i in range(len(aneis) - 1):
            for k in range(lados):
                a, b = aneis[i][k], aneis[i][(k + 1) % lados]
                c, d = aneis[i + 1][(k + 1) % lados], aneis[i + 1][k]
                meio = (a.co + b.co + c.co + d.co) / 4
                eixo = (pontos[i] + pontos[i + 1]) / 2
                self._face(bm, (a, b, c, d), meio - eixo)
        self._face(bm, aneis[0], pontos[0] - pontos[1])
        self._face(bm, aneis[-1], pontos[-1] - pontos[-2])
        self._juntar(bm, mat, base)

    def quadro(self, cantos, mat, para, base=None, uv=None):
        """Uma face plana de quatro cantos, virada para `para`."""
        bm = self._nova()
        face = self._face(bm, [bm.verts.new(Vector(c)) for c in cantos], Vector(para))
        if uv:
            camada = bm.loops.layers.uv.active
            for canto in face.loops:
                canto[camada].uv = uv(canto.vert.co)
        self._juntar(bm, mat, base)

    def parede(self, base, largura, altura, vaos, mat, fundo=0.14):
        """Parede plana com vãos de verdade: cada vão (u0, u1, v0, v1) ganha as quatro faces da espessura."""
        bm = self._nova()
        us = sorted({0.0, largura} | {u for vao in vaos for u in vao[:2]})
        vs = sorted({0.0, altura} | {v for vao in vaos for v in vao[2:]})
        cache = {}

        def ponto(u, v, z=0.0):
            chave = (round(u, 5), round(v, 5), round(z, 5))
            if chave not in cache:
                cache[chave] = bm.verts.new((u, v, z))
            return cache[chave]

        for i in range(len(us) - 1):
            for j in range(len(vs) - 1):
                cu, cv = (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2
                if any(u0 < cu < u1 and v0 < cv < v1 for u0, u1, v0, v1 in vaos):
                    continue
                self._face(bm, (ponto(us[i], vs[j]), ponto(us[i + 1], vs[j]), ponto(us[i + 1], vs[j + 1]), ponto(us[i], vs[j + 1])), EIXO_Z)
        if fundo > 0:
            for u0, u1, v0, v1 in vaos:
                lados = [((u0, v0), (u1, v0), EIXO_Y), ((u0, v1), (u1, v1), -EIXO_Y), ((u0, v0), (u0, v1), EIXO_X), ((u1, v0), (u1, v1), -EIXO_X)]
                for (a, b, para) in lados:
                    cantos = [bm.verts.new((a[0], a[1], 0)), bm.verts.new((b[0], b[1], 0)), bm.verts.new((b[0], b[1], -fundo)), bm.verts.new((a[0], a[1], -fundo))]
                    self._face(bm, cantos, para)
        self._juntar(bm, mat, base)

    def janela(self, base, u0, u1, v0, v1, mats, fundo=0.14, moldura=0.0, divisoes=None, peitoril=True):
        """Caixilho, montantes, vidro e peitoril dentro de um vão da parede."""
        largura, altura = u1 - u0, v1 - v0
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        z = -fundo + 0.045
        e = 0.055
        for v in (v0 + e / 2, v1 - e / 2):
            self.caixa(largura, e, 0.07, mats['escuro'], cu, v, z, chanfro=0.008, base=base)
        for u in (u0 + e / 2, u1 - e / 2):
            self.caixa(e, altura - 2 * e, 0.07, mats['escuro'], u, cv, z, chanfro=0.008, base=base)
        folhas = divisoes or max(1, round(largura / 0.9))
        for i in range(1, folhas):
            self.caixa(0.045, altura - 2 * e, 0.075, mats['escuro'], u0 + i * largura / folhas, cv, z, chanfro=0.008, base=base)
        zv = -fundo + 0.04
        self.quadro([(u0 + e, v0 + e, zv), (u1 - e, v0 + e, zv), (u1 - e, v1 - e, zv), (u0 + e, v1 - e, zv)], mats['vidro'], EIXO_Z, base=base)
        if moldura > 0:
            for v in (v0 - 0.025, v1 + 0.025):
                self.caixa(largura + 0.1, 0.05, moldura, mats['escuro'], cu, v, moldura / 2, chanfro=0.008, base=base)
            for u in (u0 - 0.025, u1 + 0.025):
                self.caixa(0.05, altura, moldura, mats['escuro'], u, cv, moldura / 2, chanfro=0.008, base=base)
        if peitoril:
            frente = moldura + 0.1
            tras = -fundo + 0.08
            self.caixa(largura + 0.24, 0.06, frente - tras, mats['base'], cu, v0 - 0.025 - (0.05 if moldura else 0), (frente + tras) / 2, chanfro=0.012, base=base)

    def extrusao(self, perfil, x0, x1, mat, base=None):
        """Leva um contorno fechado do plano (z, y) ao longo de x, com as duas tampas."""
        bm = self._nova()
        area = sum(perfil[i][0] * perfil[(i + 1) % len(perfil)][1] - perfil[(i + 1) % len(perfil)][0] * perfil[i][1] for i in range(len(perfil)))
        sentido = 1 if area > 0 else -1
        inicio = [bm.verts.new((x0, y, z)) for z, y in perfil]
        fim = [bm.verts.new((x1, y, z)) for z, y in perfil]
        for i in range(len(perfil)):
            j = (i + 1) % len(perfil)
            dz, dy = perfil[j][0] - perfil[i][0], perfil[j][1] - perfil[i][1]
            self._face(bm, (inicio[i], inicio[j], fim[j], fim[i]), Vector((0, -dz * sentido, dy * sentido)))
        self._face(bm, inicio, -EIXO_X if x0 < x1 else EIXO_X)
        self._face(bm, fim, EIXO_X if x0 < x1 else -EIXO_X)
        self._juntar(bm, mat, base)

    def casco(self, estacoes, mat):
        """Liga contornos (um por posição em x) numa casca fechada: a lataria do carro."""
        bm = self._nova()
        aneis = [[bm.verts.new((x, y, z)) for z, y in contorno] for x, contorno in estacoes]
        quantos = len(aneis[0])
        for i in range(len(aneis) - 1):
            centro = sum((v.co for v in aneis[i] + aneis[i + 1]), Vector()) / (2 * quantos)
            for k in range(quantos):
                a, b = aneis[i][k], aneis[i][(k + 1) % quantos]
                c, d = aneis[i + 1][(k + 1) % quantos], aneis[i + 1][k]
                meio = (a.co + b.co + c.co + d.co) / 4
                self._face(bm, (a, b, c, d), Vector((0, meio.y - centro.y, meio.z - centro.z)))
        self._face(bm, aneis[0], -EIXO_X)
        self._face(bm, aneis[-1], EIXO_X)
        self._juntar(bm, mat)

    def bolha(self, centro, raio, mat, tinta, sub=3, escala=(1, 1, 1), ruido=0.16, semente=0.0, vizinhas=(), claro=1.3, escuro=0.72):
        """Massa de folhas: esfera amassada por ruído, mais escura embaixo e onde encosta nas vizinhas."""
        bm = self._nova()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        centro = Vector(centro)
        desvio = Vector((semente * 3.1, semente * 1.7, semente * 2.3))
        direcoes = {}
        for v in bm.verts:
            d = v.co.normalized()
            direcoes[v] = d
            relevo = 1 + ruido * noise.noise(d * 1.7 + desvio) + ruido * 0.45 * noise.noise(d * 4.3 + desvio)
            v.co = centro + Vector((d.x * escala[0], d.y * escala[1], d.z * escala[2])) * raio * relevo
        tons = {}
        for v in bm.verts:
            d = direcoes[v]
            luz = escuro + (claro - escuro) * (d.y * 0.5 + 0.5) ** 0.8
            luz *= 1 + 0.07 * noise.noise(v.co * 2.6 + desvio)
            for outro, raio_da_outra in vizinhas:
                perto = (v.co - Vector(outro)).length / (raio_da_outra * 1.2)
                if perto < 1:
                    luz *= 0.55 + 0.45 * perto * perto
            tons[v] = (*(tinta * luz), 1)
        camada = bm.loops.layers.float_color.active
        for face in bm.faces:
            for canto in face.loops:
                canto[camada] = tons[canto.vert]
        # O que fica bem dentro de outra bolha não aparece: sai para o arquivo pesar menos
        dentro = [v for v in bm.verts if any((v.co - Vector(outro)).length < raio_da_outra * 0.5 for outro, raio_da_outra in vizinhas)]
        if dentro:
            bmesh.ops.delete(bm, geom=dentro, context='VERTS')
        self._juntar(bm, mat)

    # ----- Fecha a peça -----

    def criar(self):
        bm = self.bm
        for face in bm.faces:
            face.smooth = True
        if not self.suave:
            # Quina viva só onde o ângulo é grande; os chanfros ficam arredondados pela luz
            for aresta in bm.edges:
                if len(aresta.link_faces) == 2:
                    aresta.smooth = aresta.calc_face_angle() < math.radians(50)
        bm.transform(PARA_O_BLENDER)
        bm.normal_update()
        malha = bpy.data.meshes.new(self.nome)
        bm.to_mesh(malha)
        bm.free()
        for mat in self.materiais:
            malha.materials.append(mat)
        objeto = bpy.data.objects.new(self.nome, malha)
        bpy.context.scene.collection.objects.link(objeto)
        objeto.location = PARA_O_BLENDER @ self.origem
        if self.pai is not None:
            objeto.parent = self.pai
        if not self.suave:
            normais = objeto.modifiers.new('normais', 'WEIGHTED_NORMAL')
            normais.keep_sharp = True
            normais.weight = 100
        return objeto


# ---------- Casa ----------

def fazer_casa(m):
    casa = Peca('Casa')
    jan = {'escuro': m['escuro'], 'vidro': m['vidro'], 'base': m['base']}

    # Embasamento
    casa.caixa(LARGURA + 0.2, 0.3, FUNDO + 0.2, m['base'], 0, 0.15, 0, chanfro=0.02)

    # Paredes com os vãos das janelas e da porta
    frente = base_de(Vector((-LARGURA / 2, 0.1, FRENTE)), EIXO_X, EIXO_Y)
    fundos = base_de(Vector((LARGURA / 2, 0.1, -FRENTE)), -EIXO_X, EIXO_Y)
    esquerda = base_de(Vector((-LARGURA / 2, 0.1, -FRENTE)), EIXO_Z, EIXO_Y)
    direita = base_de(Vector((LARGURA / 2, 0.1, FRENTE)), -EIXO_Z, EIXO_Y)
    sala = (0.65, 3.35, 0.9, 2.4)
    porta = (5.05, 6.85, 0.2, 2.35)
    quarto = (7.65, 9.55, 1.0, 2.3)
    casa.parede(frente, LARGURA, 3.0, [sala, porta, quarto], m['parede'])
    cozinha = (4.0, 6.2, 1.0, 2.3)
    banheiro = (1.5, 2.3, 1.75, 2.3)
    casa.parede(fundos, LARGURA, 3.0, [cozinha, banheiro], m['parede'])
    lateral_a = (4.05, 5.85, 1.0, 2.3)
    lateral_b = (1.55, 2.75, 1.0, 2.3)
    casa.parede(esquerda, FUNDO, PAREDE, [lateral_a, lateral_b], m['parede'])
    casa.parede(direita, FUNDO, PAREDE, [], m['parede'])
    casa.janela(frente, *sala, jan)
    casa.janela(frente, *quarto, jan, moldura=0.07)
    casa.janela(fundos, *cozinha, jan)
    casa.janela(fundos, *banheiro, jan, divisoes=1)
    casa.janela(esquerda, *lateral_a, jan)
    casa.janela(esquerda, *lateral_b, jan, divisoes=2)

    # Empenas, com a veneziana do forro
    altura_da_empena = SUBIDA * (FUNDO / 2 / MEIA_AGUA)
    for lado in (-1, 1):
        x = lado * LARGURA / 2
        casa.quadro([(x, PAREDE + 0.1, -FRENTE), (x, PAREDE + 0.1, FRENTE), (x, PAREDE + 0.1 + altura_da_empena, 0), (x, PAREDE + 0.1 + altura_da_empena, 0.001)], m['parede'], (lado, 0, 0))
        casa.caixa(0.05, 0.42, 0.62, m['escuro'], x + lado * 0.02, PAREDE + 0.62, 0, chanfro=0.01)
        for i in range(4):
            casa.caixa(0.04, 0.03, 0.52, m['base'], x + lado * 0.04, PAREDE + 0.48 + i * 0.095, 0, chanfro=0.006, giro=giro_z(lado * 0.5))

    # Ripado de madeira na fachada, à direita da porta, com um fundo mais escuro entre as ripas
    casa.parede(frente @ mover(7.05, 0.2, 0.006), 3.1, 2.65, [(0.55, 2.55, 0.74, 2.15)], m['madeira_escura'], fundo=0)
    for i in range(31):
        u = 7.1 + i * 0.1
        if 7.58 < u < 9.62:
            casa.caixa(0.075, 0.71, 0.045, m['madeira'], u, 0.2 + 0.355, 0.0225, chanfro=0.008, base=frente)
            casa.caixa(0.075, 0.5, 0.045, m['madeira'], u, 2.35 + 0.25, 0.0225, chanfro=0.008, base=frente)
        else:
            casa.caixa(0.075, 2.65, 0.045, m['madeira'], u, 0.2 + 1.325, 0.0225, chanfro=0.008, base=frente)

    # Porta de madeira com puxador, vidro lateral e arandela
    z = -0.14 + 0.045
    casa.caixa(1.8, 0.06, 0.08, m['escuro'], 5.95, 2.32, z, chanfro=0.008, base=frente)
    for u, altura in ((5.08, 2.09), (6.82, 2.09), (6.24, 2.09)):
        casa.caixa(0.06, altura, 0.08, m['escuro'], u, 0.2 + altura / 2, z, chanfro=0.008, base=frente)
    casa.caixa(1.1, 2.09, 0.05, m['madeira'], 5.66, 1.245, -0.09, chanfro=0.012, base=frente)
    for i in range(1, 5):
        casa.caixa(1.0, 0.014, 0.012, m['madeira_escura'], 5.66, 0.2 + 2.09 * i / 5, -0.064, chanfro=0, base=frente)
    casa.caixa(0.03, 0.9, 0.03, m['aluminio'], 6.08, 1.25, -0.02, chanfro=0.008, base=frente)
    for v in (0.9, 1.6):
        casa.caixa(0.02, 0.02, 0.05, m['aluminio'], 6.08, v, -0.045, chanfro=0, base=frente)
    casa.quadro([(6.27, 0.26, -0.1), (6.79, 0.26, -0.1), (6.79, 2.29, -0.1), (6.27, 2.29, -0.1)], m['vidro'], EIXO_Z, base=frente)
    casa.caixa(0.52, 0.06, 0.07, m['escuro'], 6.53, 0.23, z, chanfro=0.008, base=frente)
    casa.caixa(0.11, 0.24, 0.08, m['escuro'], 4.75, 1.95, 0.04, chanfro=0.012, base=frente)
    casa.caixa(0.075, 0.13, 0.03, m['lampada'], 4.75, 1.93, 0.09, chanfro=0.008, base=frente)

    # Varanda: piso, degrau, marquise com forro de madeira, pilares e capacho
    casa.caixa(3.2, 0.3, 1.7, m['base'], 0.85, 0.15, FRENTE + 0.85, chanfro=0.02)
    casa.caixa(2.0, 0.15, 0.45, m['base'], 0.85, 0.075, FRENTE + 1.9, chanfro=0.02)
    casa.caixa(3.2, 0.12, 1.75, m['escuro'], 0.85, 2.62, FRENTE + 0.875, chanfro=0.015)
    casa.caixa(3.0, 0.03, 1.6, m['madeira'], 0.85, 2.55, FRENTE + 0.85, chanfro=0.006)
    for x in (-0.6, 2.3):
        casa.caixa(0.1, 2.27, 0.1, m['escuro'], x, 0.3 + 1.135, FRENTE + 1.55, chanfro=0.012)
    casa.caixa(0.9, 0.025, 0.5, m['terra'], 0.6, 0.31, FRENTE + 0.45, chanfro=0.008)

    # Garagem de laje plana, colada à casa, com portão seccional e janela lateral
    gx, gz = LARGURA / 2 + 2.1, 0.9
    g_frente = base_de(Vector((gx - 2.1, 0, gz + 2.45)), EIXO_X, EIXO_Y)
    g_direita = base_de(Vector((gx + 2.1, 0, gz + 2.45)), -EIXO_Z, EIXO_Y)
    g_fundos = base_de(Vector((gx + 2.1, 0, gz - 2.45)), -EIXO_X, EIXO_Y)
    casa.parede(g_frente, 4.2, 2.8, [(0.45, 3.75, 0.0, 2.27)], m['parede'], fundo=0.12)
    casa.parede(g_direita, 4.9, 2.8, [(1.75, 3.15, 1.45, 2.1)], m['parede'])
    casa.parede(g_fundos, 4.2, 2.8, [], m['parede'])
    casa.janela(g_direita, 1.75, 3.15, 1.45, 2.1, jan, divisoes=2)
    casa.caixa(4.5, 0.22, 5.2, m['escuro'], gx, 2.9, gz, chanfro=0.02)
    casa.caixa(4.56, 0.04, 5.26, m['base'], gx, 3.02, gz, chanfro=0.012)
    for i in range(5):
        casa.caixa(3.3, 0.435, 0.05, m['portao'], 2.1, 0.05 + 0.2175 + i * 0.444, -0.07, chanfro=0.014, base=g_frente)
    casa.caixa(0.5, 0.03, 0.03, m['aluminio'], 2.1, 0.32, -0.035, chanfro=0.008, base=g_frente)
    casa.caixa(0.11, 0.2, 0.07, m['escuro'], 4.0, 2.05, 0.035, chanfro=0.012, base=g_frente)
    casa.caixa(0.075, 0.1, 0.03, m['lampada'], 4.0, 2.03, 0.08, chanfro=0.008, base=g_frente)

    # ----- Telhado: forro, testeiras, cumeeira, calhas e condutores (as telhas vão em outra peça) -----
    telhado = Peca('Telhado', uv=True)
    seno, cosseno = math.sin(INCLINACAO), math.cos(INCLINACAO)
    cume, beiral = -2.14, 2.3625
    comprimento = beiral - cume
    meio = (cume + beiral) / 2
    fiadas = 13
    passo = comprimento / fiadas
    largura_da_telha = 0.42
    for lado in (1, -1):
        agua = mover(0, PAREDE + 0.9, lado * 1.975) @ (giro_x(INCLINACAO) if lado > 0 else giro_y(math.pi) @ giro_x(INCLINACAO))
        casa.caixa(LARGURA + 0.9, 0.06, comprimento, m['parede'], 0, -0.05, meio, chanfro=0.01, base=agua)
        casa.caixa(LARGURA + 0.98, 0.2, 0.04, m['parede'], 0, -0.07, beiral + 0.02, chanfro=0.01, base=agua)
        for x in (-1, 1):
            casa.caixa(0.05, 0.21, comprimento + 0.04, m['parede'], x * (LARGURA / 2 + 0.47), -0.035, meio + 0.02, chanfro=0.01, base=agua)
        # Cada fiada de telhas é uma tábua levemente inclinada que cobre a de baixo
        for i in range(fiadas):
            z0 = cume + i * passo
            desvio = (i * 0.37) % 1

            def uv(p, z0=z0, desvio=desvio):
                return ((p.x + LARGURA / 2 + 0.45) / (largura_da_telha * TELHAS_POR_IMAGEM) + desvio, 1 - min(1, max(0, (p.z - z0) / passo)))

            telhado.caixa(LARGURA + 0.9, 0.06, passo + 0.03, m['telha'], 0, 0.0325, z0 + passo / 2 - 0.015, chanfro=0.008, giro=giro_x(-math.atan2(0.035, passo)), base=agua, uv=uv)

        # Calha de meia-cana e condutores de descida
        ponta = agua @ Vector((0, -0.12, beiral + 0.12))
        raio, parede_da_calha = 0.085, 0.018
        passos = 6
        fora = [(ponta.z + raio * math.cos(math.pi + math.pi * k / passos) * 1, ponta.y + raio * math.sin(math.pi + math.pi * k / passos)) for k in range(passos + 1)]
        dentro = [(ponta.z + (raio - parede_da_calha) * math.cos(2 * math.pi - math.pi * k / passos), ponta.y + (raio - parede_da_calha) * math.sin(2 * math.pi - math.pi * k / passos)) for k in range(passos + 1)]
        casa.extrusao(fora + dentro, -LARGURA / 2 - 0.47, LARGURA / 2 + 0.47, m['escuro'])
        sentido = 1 if lado > 0 else -1
        for x in ((-4.95,) if lado > 0 else (-4.95, 4.95)):
            parede_z = sentido * (FRENTE + 0.07)
            casa.tubo([(x, ponta.y - raio + 0.02, ponta.z), (x, ponta.y - 0.22, ponta.z - sentido * 0.06), (x, 2.62, parede_z + sentido * 0.02), (x, 2.45, parede_z), (x, 0.42, parede_z), (x, 0.3, parede_z + sentido * 0.05), (x, 0.24, parede_z + sentido * 0.2)], 0.04, m['escuro'], lados=8)
            for y in (0.8, 2.2):
                casa.caixa(0.13, 0.03, 0.07, m['escuro'], x, y, parede_z - sentido * 0.02, chanfro=0.006)

    # Cumeeira: telhas de capa sobrepostas
    altura_do_cume = PAREDE + 0.9 + 0.08 * cosseno - cume * seno
    quantas = 18
    tamanho = (LARGURA + 0.96) / quantas
    for i in range(quantas):
        casa.caixa(tamanho + 0.05, 0.085, 0.4, m['escuro'], -(LARGURA + 0.96) / 2 + tamanho * (i + 0.5), altura_do_cume - 0.045, 0, chanfro=0.03, seg=2, giro=giro_z(0.045))

    # ----- Inversor, medidor e eletrodutos, na parede lateral -----
    parede_lateral = base_de(Vector((-LARGURA / 2, 0, 0)), EIXO_Z, EIXO_Y)
    casa.caixa(0.58, 0.78, 0.19, m['inversor'], 2.9, 1.45, 0.095, chanfro=0.035, seg=2, base=parede_lateral)
    casa.caixa(0.5, 0.2, 0.02, m['medidor'], 2.9, 1.19, 0.195, chanfro=0.008, base=parede_lateral)
    casa.caixa(0.2, 0.1, 0.012, m['escuro'], 2.9, 1.56, 0.193, chanfro=0.004, base=parede_lateral)
    casa.caixa(0.3, 0.04, 0.014, m['led'], 2.9, 1.7, 0.193, chanfro=0.004, base=parede_lateral)
    for u in (2.74, 2.9, 3.06):
        casa.cilindro(0.025, 0.025, 0.07, m['escuro'], u, 1.03, 0.1, lados=8, base=parede_lateral)
    # Eletroduto que desce do telhado até o inversor (é por ele que as gotas de energia passam no site)
    casa.tubo([(3.2, PAREDE + 0.35, 0.12), (3.02, PAREDE + 0.05, 0.12), (2.9, PAREDE - 0.2, 0.12), (2.9, 1.84, 0.12)], 0.032, m['escuro'], lados=8, base=parede_lateral)
    for v in (2.2, 2.6):
        casa.caixa(0.11, 0.03, 0.05, m['aluminio'], 2.9, v, 0.1, chanfro=0.006, base=parede_lateral)
    # Medidor com visor e a entrada do ramal da rua
    casa.caixa(0.42, 0.55, 0.17, m['medidor'], 2.15, 1.4, 0.085, chanfro=0.02, base=parede_lateral)
    casa.caixa(0.26, 0.2, 0.012, m['escuro'], 2.15, 1.5, 0.172, chanfro=0.004, base=parede_lateral)
    casa.cilindro(0.06, 0.06, 0.012, m['inversor'], 2.15, 1.5, 0.18, lados=14, giro=giro_x(math.pi / 2), base=parede_lateral)
    casa.tubo([(2.15, 1.67, 0.1), (2.15, 2.72, 0.1)], 0.03, m['escuro'], lados=8, base=parede_lateral)
    casa.cilindro(0.05, 0.03, 0.09, m['escuro'], 2.15, 2.76, 0.1, lados=8, base=parede_lateral)
    casa.tubo([(2.61, 1.22, 0.08), (2.36, 1.22, 0.08)], 0.022, m['escuro'], lados=6, base=parede_lateral)

    # Canteiros de terra na frente da casa, onde ficam as moitas
    casa.caixa(4.2, 0.1, 1.15, m['terra'], -2.95, 0.05, 4.55, chanfro=0.04, seg=2)
    casa.caixa(2.7, 0.1, 1.15, m['terra'], 3.7, 0.05, 4.65, chanfro=0.04, seg=2)

    casa.criar()
    telhado.criar()


# ---------- Painel solar ----------

def fazer_painel(m):
    painel = Peca('Painel', uv=True)
    largura, comprimento, perfil = 1.04, 1.78, 0.035
    for x in (-1, 1):
        painel.caixa(perfil, 0.04, comprimento, m['aluminio'], x * (largura - perfil) / 2, 0.005, 0, chanfro=0.006)
    for z in (-1, 1):
        painel.caixa(largura - 2 * perfil, 0.04, perfil, m['aluminio'], 0, 0.005, z * (comprimento - perfil) / 2, chanfro=0.006)
    lx, lz = largura / 2 - perfil, comprimento / 2 - perfil
    painel.quadro([(-lx, 0.017, -lz), (lx, 0.017, -lz), (lx, 0.017, lz), (-lx, 0.017, lz)], m['celula'], EIXO_Y, uv=lambda p: ((p.x + lx) / (2 * lx), (p.z + lz) / (2 * lz)))
    painel.quadro([(-lx, -0.012, -lz), (lx, -0.012, -lz), (lx, -0.012, lz), (-lx, -0.012, lz)], m['escuro'], -EIXO_Y)
    # Trilhos de fixação e grampos: o trilho tem a largura do passo entre painéis, para emendar no vizinho
    for z in (-0.55, 0.55):
        painel.caixa(1.12, 0.035, 0.04, m['aluminio'], 0, -0.0325, z, chanfro=0.005)
        for x in (-1, 1):
            painel.caixa(0.03, 0.022, 0.06, m['aluminio'], x * 0.54, 0.018, z, chanfro=0.004)
    painel.criar()


# ---------- Poste da rede e luminária da rua ----------

def fazer_poste(m):
    poste = Peca('Poste')
    poste.cilindro(0.17, 0.13, 7.4, m['madeira_do_poste'], 0, 3.7, 0, lados=14)
    poste.cilindro(0.3, 0.27, 0.12, m['base'], 0, 0.06, 0, lados=14, chanfro=0.02)
    poste.cilindro(0.15, 0.15, 0.03, m['galvanizado'], 0, 7.41, 0, lados=14)
    # Cruzeta com mãos-francesas e três isoladores, um para cada cabo da rua
    poste.caixa(0.11, 0.13, 2.3, m['madeira_do_poste'], -0.16, 6.78, 0, chanfro=0.012)
    for lado in (-1, 1):
        comprimento = math.hypot(0.7, 0.62)
        poste.caixa(0.02, 0.05, comprimento, m['galvanizado'], -0.23, 6.42, lado * 0.35, chanfro=0.004, giro=giro_x(lado * math.atan2(0.62, 0.7)))
        poste.cilindro(0.016, 0.016, 0.1, m['galvanizado'], -0.2, 6.78, lado * 0.45, lados=6, giro=giro_z(math.pi / 2))
    for z in (-0.9, 0, 0.9):
        poste.cilindro(0.014, 0.014, 0.08, m['galvanizado'], -0.16, 6.88, z, lados=6)
        for raio, altura, y in ((0.06, 0.035, 6.895), (0.04, 0.03, 6.925), (0.058, 0.035, 6.955), (0.034, 0.03, 6.985)):
            poste.cilindro(raio, raio * 0.82, altura, m['ceramica'], -0.16, y, z, lados=10)
    # Transformador com buchas e aletas
    tx = -0.5
    poste.cilindro(0.29, 0.29, 0.78, m['galvanizado'], tx, 5.5, 0, lados=16, chanfro=0.03)
    poste.cilindro(0.31, 0.31, 0.04, m['galvanizado'], tx, 5.9, 0, lados=16)
    poste.caixa(0.22, 0.09, 0.09, m['galvanizado'], -0.22, 5.72, 0, chanfro=0.008)
    poste.caixa(0.22, 0.09, 0.09, m['galvanizado'], -0.22, 5.28, 0, chanfro=0.008)
    for z in (-0.12, 0.12):
        poste.cilindro(0.02, 0.02, 0.1, m['galvanizado'], tx, 5.95, z, lados=6)
        for i in range(3):
            poste.cilindro(0.05 - i * 0.006, 0.04 - i * 0.006, 0.04, m['ceramica'], tx, 6.0 + i * 0.045, z, lados=10)
        poste.tubo([(tx, 6.13, z), (tx + 0.1, 6.5, z * 2.2), (-0.16, 6.9, z * 5)], 0.012, m['escuro'], lados=5)
    for i in range(7):
        angulo = math.pi * (0.5 + i / 6)
        poste.caixa(0.1, 0.5, 0.012, m['galvanizado'], tx + math.cos(angulo) * 0.33, 5.48, math.sin(angulo) * 0.33, chanfro=0, giro=giro_y(-angulo))
    # Placa de identificação
    poste.caixa(0.012, 0.22, 0.15, m['inversor'], 0.165, 2.1, 0, chanfro=0.003)
    poste.criar()

    luminaria = Peca('Luminaria')
    luminaria.cilindro(0.15, 0.12, 0.28, m['escuro'], 0, 0.14, 0, lados=12, chanfro=0.02)
    luminaria.cilindro(0.09, 0.06, 4.8, m['escuro'], 0, 2.5, 0, lados=12)
    luminaria.tubo([(0, 4.86, 0), (0, 5.02, 0.12), (0, 5.14, 0.4), (0, 5.17, 0.8), (0, 5.14, 1.15)], [0.055, 0.05, 0.045, 0.042, 0.04], m['escuro'], lados=8)
    luminaria.caixa(0.3, 0.09, 0.66, m['escuro'], 0, 5.1, 1.4, chanfro=0.03, seg=2)
    luminaria.caixa(0.22, 0.03, 0.46, m['lampada'], 0, 5.048, 1.43, chanfro=0.008)
    luminaria.criar()


# ---------- Jardim ----------

VERDES = (0x3f8f4a, 0x4ea457, 0x347a41)


def fazer_arvore(nome, m, bolhas, galhos, semente):
    arvore = Peca(nome)
    arvore.tubo([(0, 0, 0), (0.0, 0.12, 0.0), (0.03, 0.8, 0.02), (-0.03, 1.6, -0.03), (0.0, 2.3, 0.0), (0.02, 3.0, 0.0)], [0.34, 0.26, 0.2, 0.17, 0.14, 0.09], m['tronco'], lados=10)
    for ponta in galhos:
        arvore.tubo([(0, 1.75, 0), tuple(c * 0.55 + o * 0.45 for c, o in zip(ponta, (0, 1.75, 0))), ponta], [0.1, 0.075, 0.05], m['tronco'], lados=6)
    tronco = arvore.criar()
    copa = Peca(nome + 'Copa', pai=tronco, origem=(0, 2.2, 0), suave=True, cores=True)
    for i, (x, y, z, raio) in enumerate(bolhas):
        vizinhas = [((ox, oy, oz), oraio) for j, (ox, oy, oz, oraio) in enumerate(bolhas) if j != i]
        copa.bolha((x, y, z), raio, m['folha'], cor(VERDES[i % 3]), escala=(1, 0.9, 1), semente=semente + i * 1.37, vizinhas=vizinhas)
    copa.criar()


def fazer_jardim(m):
    fazer_arvore('ArvoreA', m, [(0, 0.9, 0, 1.25), (0.75, 0.45, 0.2, 0.9), (-0.7, 0.5, -0.25, 0.95), (0.1, 0.4, -0.75, 0.85), (-0.1, 1.55, 0.15, 0.8), (0.15, 0.35, 0.8, 0.75)], [(0.6, 2.55, 0.15), (-0.55, 2.6, -0.2), (0.1, 2.5, -0.6)], 1.0)
    fazer_arvore('ArvoreB', m, [(0, 1.0, 0, 1.05), (0.5, 0.3, 0.3, 0.78), (-0.5, 0.35, -0.2, 0.8), (0.05, 0.25, -0.55, 0.7), (0.05, 1.95, 0, 0.82), (-0.05, 2.7, 0.05, 0.52)], [(0.42, 2.45, 0.25), (-0.42, 2.5, -0.15)], 5.0)

    # Cercas-vivas das divisas, no lugar em que ficam no terreno
    sebes = Peca('Sebes', suave=True, cores=True)
    tinta = cor(0x3c7f45)
    for cx, cz, lx, lz in ((-13.4, -0.6, 0.9, 19), (13.4, -0.6, 0.9, 19), (0, -10.1, 27.7, 0.9)):
        bm = sebes._nova()
        ao_longo_de_x = lx > lz
        comprimento, meia = max(lx, lz), min(lx, lz) / 2
        alto = 1.2
        perfil = [(-1, 0), (-1.04, 0.35), (-1.0, 0.72), (-0.8, 0.93), (-0.35, 1.02), (0.35, 1.02), (0.8, 0.93), (1.0, 0.72), (1.04, 0.35), (1, 0)]
        aneis = []
        quantos = round(comprimento / 0.45)
        for i in range(quantos + 1):
            s = -comprimento / 2 + comprimento * i / quantos
            encolhe = 0.8 if i in (0, quantos) else 1
            anel = []
            for t, y in perfil:
                lugar = Vector((cx + s, y * alto * encolhe, cz + t * meia * encolhe)) if ao_longo_de_x else Vector((cx + t * meia * encolhe, y * alto * encolhe, cz + s))
                fora = Vector((0, y - 0.45, t)) if ao_longo_de_x else Vector((t, y - 0.45, 0))
                if y > 0:
                    lugar += fora.normalized() * (0.1 * noise.noise(lugar * 0.8) + 0.05 * noise.noise(lugar * 2.4))
                anel.append(bm.verts.new(lugar))
            aneis.append(anel)
        for i in range(quantos):
            for k in range(len(perfil) - 1):
                a, b, c, d = aneis[i][k], aneis[i][k + 1], aneis[i + 1][k + 1], aneis[i + 1][k]
                t, y = (perfil[k][0] + perfil[k + 1][0]) / 2, (perfil[k][1] + perfil[k + 1][1]) / 2
                Peca._face(bm, (a, b, c, d), Vector((0, y - 0.4, t)) if ao_longo_de_x else Vector((t, y - 0.4, 0)))
        ponta = EIXO_X if ao_longo_de_x else EIXO_Z
        Peca._face(bm, aneis[0], -ponta)
        Peca._face(bm, aneis[-1], ponta)
        camada = bm.loops.layers.float_color.active
        for face in bm.faces:
            for canto in face.loops:
                p = canto.vert.co
                luz = (0.8 + 0.45 * p.y / alto) * (1 + 0.13 * noise.noise(p * 1.9) + 0.06 * noise.noise(p * 5.0))
                canto[camada] = (*(tinta * luz), 1)
        sebes._juntar(bm, m['folha'])
    sebes.criar()

    # Moita com flores
    moita = Peca('Moita', suave=True, cores=True)
    massas = [((0, 0.4, 0), 0.55), ((0.5, 0.3, 0.08), 0.36), ((-0.45, 0.28, -0.05), 0.4)]
    for i, (centro, raio) in enumerate(massas):
        vizinhas = [massas[j] for j in range(len(massas)) if j != i]
        moita.bolha(centro, raio, m['folha'], cor(0x4b9552), escala=(1.2, 0.8, 1.0) if i == 0 else (1, 0.85, 1), ruido=0.2, semente=9 + i, vizinhas=vizinhas, escuro=0.75)
    sorteio = random.Random(11)
    flores = (0xff7a59, 0xffd166, 0xffffff)
    for i in range(11):
        giro, alto = sorteio.uniform(-1.3, 1.3), sorteio.uniform(0.25, 1.0)
        direcao = Vector((math.sin(giro) * math.cos(alto), math.sin(alto), math.cos(giro) * math.cos(alto)))
        lugar = Vector((direcao.x * 0.55 * 1.2, 0.4 + direcao.y * 0.55 * 0.8, direcao.z * 0.55)) * 1.02
        lugar.y = 0.4 + direcao.y * 0.55 * 0.8 * 1.04
        moita.bolha(lugar, 0.075, m['folha'], cor(flores[i % 3]), sub=2, escala=(1, 0.7, 1), ruido=0.0, claro=1.05, escuro=0.85)
    moita.criar()


# ---------- Carro ----------

def contorno(embaixo, em_cima, y0, y1, raio, passos=3):
    """Corte da lataria no plano (z, y): um trapézio de cantos arredondados."""
    raio = min(raio, (y1 - y0) / 2 - 0.001, em_cima - 0.001)
    cantos = [(embaixo - raio, y0 + raio, -90), (em_cima - raio, y1 - raio, 0), (-(em_cima - raio), y1 - raio, 90), (-(embaixo - raio), y0 + raio, 180)]
    pontos = []
    for cz, cy, inicio in cantos:
        for k in range(passos + 1):
            angulo = math.radians(inicio + 90 * k / passos)
            pontos.append((cz + raio * math.cos(angulo), cy + raio * math.sin(angulo)))
    return pontos


def fazer_carro(m):
    carro = Peca('Carro')
    lataria = [(-2.09, 0.7, 0.7, 0.5, 0.8, 0.1), (-2.04, 0.82, 0.82, 0.4, 0.9, 0.12), (-1.85, 0.87, 0.86, 0.34, 0.95, 0.12), (-0.9, 0.88, 0.87, 0.32, 0.96, 0.12),
               (0.5, 0.88, 0.87, 0.32, 0.95, 0.12), (1.3, 0.87, 0.86, 0.32, 0.87, 0.12), (1.85, 0.86, 0.84, 0.34, 0.8, 0.12), (2.04, 0.8, 0.78, 0.4, 0.75, 0.11), (2.09, 0.68, 0.66, 0.48, 0.68, 0.09)]
    carro.casco([(x, contorno(a, b, y0, y1, r)) for x, a, b, y0, y1, r in lataria], m['lataria'])

    # Cabine da cor da lataria; os vidros são placas escuras coladas por fora
    def lado_da_cabine(y):
        return 0.8 - 0.2 * (y - 0.92)

    cabine = [(-1.78, 0.93, 0.95, 0.012), (-1.25, 0.92, 1.4, 0.07), (-0.3, 0.92, 1.44, 0.07), (0.45, 0.92, 1.42, 0.07), (1.22, 0.9, 0.95, 0.012)]
    carro.casco([(x, contorno(lado_da_cabine(y0), lado_da_cabine(y1), y0, y1, r)) for x, y0, y1, r in cabine], m['lataria'])
    folga = 0.012
    for lado in (-1, 1):
        for janela in ([(0.98, 1.0), (0.42, 1.355), (-0.24, 1.37), (-0.24, 1.0)], [(-0.36, 1.0), (-0.36, 1.37), (-1.18, 1.345), (-1.6, 1.0)]):
            carro.quadro([(x, y, lado * (lado_da_cabine(y) + folga)) for x, y in janela], m['vidro_do_carro'], (0, 0.2, lado))
    # Para-brisa e vidro de trás, cada um no seu plano inclinado
    for (x0, y0), (x1, y1), normal, de, ate in (((0.45, 1.42), (1.22, 0.95), (0.521, 0.854), 0.1, 0.9), ((-1.25, 1.4), (-1.78, 0.95), (-0.647, 0.762), 0.12, 0.86)):
        cantos = []
        for t, sinal in ((de, -1), (de, 1), (ate, 1), (ate, -1)):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            cantos.append((x + normal[0] * folga, y + normal[1] * folga, sinal * (lado_da_cabine(y) - 0.09)))
        carro.quadro(cantos, m['vidro_do_carro'], (normal[0], normal[1], 0))
    for lado in (-1, 1):
        # Retrovisor, soleira escura, caixa de roda e roda
        carro.caixa(0.1, 0.09, 0.16, m['lataria'], 0.72, 1.0, lado * 0.92, chanfro=0.025, seg=2)
        carro.caixa(2.0, 0.09, 0.03, m['pneu'], 0, 0.37, lado * 0.872, chanfro=0.008)
        for x in (-1.3, 1.3):
            carro.cilindro(0.43, 0.43, 0.03, m['pneu'], x, 0.36, lado * 0.872, lados=24, giro=giro_x(math.pi / 2))
            carro.cilindro(0.34, 0.34, 0.24, m['pneu'], x, 0.34, lado * 0.82, lados=24, chanfro=0.045, giro=giro_x(math.pi / 2))
            carro.cilindro(0.22, 0.22, 0.02, m['roda'], x, 0.34, lado * 0.935, lados=16, giro=giro_x(math.pi / 2))
            carro.cilindro(0.07, 0.07, 0.03, m['pneu'], x, 0.34, lado * 0.94, lados=10, giro=giro_x(math.pi / 2))
        # Faróis (acendem ao entardecer) e lanternas
        carro.caixa(0.06, 0.1, 0.34, m['lampada'], 2.055, 0.66, lado * 0.5, chanfro=0.02, seg=2)
        carro.caixa(0.06, 0.1, 0.3, m['lanterna'], -2.055, 0.74, lado * 0.55, chanfro=0.02, seg=2)
    # Grade, para-choques e placas
    carro.caixa(0.05, 0.1, 0.56, m['pneu'], 2.07, 0.58, 0, chanfro=0.015)
    for x in (-2.06, 2.06):
        carro.caixa(0.1, 0.1, 1.5, m['pneu'], x, 0.43, 0, chanfro=0.03, seg=2)
        carro.caixa(0.03, 0.09, 0.36, m['inversor'], x * 1.02, 0.44 if x > 0 else 0.6, 0, chanfro=0.008)
    carro.criar()


# ---------- Casa vizinha ----------

def fazer_vizinha(m):
    casa = Peca('Vizinha')
    jan = {'escuro': m['escuro'], 'vidro': m['vidro'], 'base': m['base']}
    casa.caixa(9.16, 0.26, 7.16, m['base'], 0, 0.13, 0, chanfro=0.02)
    casa.caixa(9, 2.9, 7, m['vizinha_parede'], 0, 1.45, 0, chanfro=0.015)
    inclinacao = math.atan2(1.54, 3.85)
    comprimento = math.hypot(1.54, 3.85) + 0.12
    for lado in (-1, 1):
        casa.quadro([(lado * 4.5, 2.9, -3.5), (lado * 4.5, 2.9, 3.5), (lado * 4.5, 4.3, 0), (lado * 4.5, 4.3, 0.001)], m['vizinha_parede'], (lado, 0, 0))
        agua = mover(0, 3.53, lado * 1.925) @ (giro_x(inclinacao) if lado > 0 else giro_y(math.pi) @ giro_x(inclinacao))
        casa.caixa(9.8, 0.08, comprimento, m['parede'], 0, -0.04, 0.06, chanfro=0.01, base=agua)
        fiadas = 8
        passo = comprimento / fiadas
        for i in range(fiadas):
            casa.caixa(9.8, 0.07, passo + 0.03, m['vizinha_telhado'], 0, 0.04, -comprimento / 2 + 0.06 + (i + 0.5) * passo - 0.015, chanfro=0.008, giro=giro_x(-math.atan2(0.04, passo)), base=agua)
        casa.caixa(9.86, 0.2, 0.04, m['parede'], 0, -0.06, comprimento / 2 + 0.08, chanfro=0.01, base=agua)
    casa.caixa(9.84, 0.1, 0.42, m['escuro'], 0, 4.4, 0, chanfro=0.03, seg=2)
    # Fachada: porta com degrau e duas janelas; nas laterais e nos fundos, uma janela cada
    frente = base_de(Vector((-4.5, 0, 3.5)), EIXO_X, EIXO_Y)
    casa.caixa(1.12, 2.1, 0.06, m['escuro'], 5.7, 1.31, 0.03, chanfro=0.01, base=frente)
    casa.caixa(0.96, 1.96, 0.05, m['madeira'], 5.7, 1.28, 0.05, chanfro=0.01, base=frente)
    casa.caixa(1.5, 0.26, 0.7, m['base'], 5.7, 0.13, 0.4, chanfro=0.02, base=frente)

    def vitrine(base, u0, u1, v0, v1):
        largura, altura = u1 - u0, v1 - v0
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        casa.quadro([(u0, v0, 0.03), (u1, v0, 0.03), (u1, v1, 0.03), (u0, v1, 0.03)], m['vidro'], EIXO_Z, base=base)
        for v in (v0, v1):
            casa.caixa(largura + 0.1, 0.07, 0.08, m['escuro'], cu, v, 0.03, chanfro=0.01, base=base)
        for u in (u0, cu, u1):
            casa.caixa(0.07 if u != cu else 0.05, altura, 0.08, m['escuro'], u, cv, 0.03, chanfro=0.01, base=base)
        casa.caixa(largura + 0.3, 0.06, 0.16, m['base'], cu, v0 - 0.06, 0.06, chanfro=0.012, base=base)

    vitrine(frente, 1.5, 3.5, 1.1, 2.3)
    vitrine(frente, 7.1, 8.3, 1.1, 2.3)
    vitrine(base_de(Vector((4.5, 0, -3.5)), -EIXO_X, EIXO_Y), 3.4, 5.6, 1.1, 2.3)
    vitrine(base_de(Vector((-4.5, 0, -3.5)), EIXO_Z, EIXO_Y), 2.4, 4.4, 1.1, 2.3)
    vitrine(base_de(Vector((4.5, 0, 3.5)), -EIXO_Z, EIXO_Y), 2.6, 4.6, 1.1, 2.3)
    casa.criar()


# ---------- Montagem ----------

def materiais():
    return {
        'parede': material('Parede', 0xf6f2ea, 0.9),
        'base': material('Base', 0xbdb7ac, 0.95),
        'madeira': material('Madeira', 0xa9744a, 0.7),
        'madeira_escura': material('MadeiraEscura', 0x6a4529, 0.8),
        'escuro': material('Escuro', 0x23272f, 0.6, 0.2),
        'vidro': material('Vidro', 0x86b9dc, 0.06, 0.35),
        'telha': material('Telha', 0xffffff, 0.72, 0.1, textura=textura_das_telhas()),
        'portao': material('Portao', 0x4a505c, 0.5, 0.4),
        'inversor': material('Inversor', 0xf4f6f8, 0.4, 0.1),
        'medidor': material('Medidor', 0x8e959e, 0.5, 0.3),
        'led': material('Led', 0x1fd38a, 0.5),
        'lampada': material('Lampada', 0xfff3c4, 0.5),
        'aluminio': material('Aluminio', 0xdfe5ec, 0.35, 0.8),
        'celula': material('Celula', 0xffffff, 0.18, 0.6, textura=textura_do_painel()),
        'madeira_do_poste': material('MadeiraDoPoste', 0x6b5644, 0.9),
        'galvanizado': material('Galvanizado', 0x98a2ac, 0.5, 0.6),
        'ceramica': material('Ceramica', 0xe9e4d8, 0.3),
        'tronco': material('Tronco', 0x6e4f37, 0.9),
        'folha': material('Folha', 0xffffff, 0.9, cor_de_vertice=True),
        'terra': material('Terra', 0x5b4433, 1.0),
        'lataria': material('Lataria', 0xe9edf2, 0.35, 0.5),
        'vidro_do_carro': material('VidroDoCarro', 0x1e2a36, 0.1, 0.6),
        'pneu': material('Pneu', 0x17191d, 0.9),
        'roda': material('Roda', 0xc9ced6, 0.3, 0.8),
        'lanterna': material('Lanterna', 0xc9302c, 0.4),
        'vizinha_parede': material('VizinhaParede', 0xe9e3d6, 0.9),
        'vizinha_telhado': material('VizinhaTelhado', 0x8d4f3c, 0.8),
    }


def previa(pasta):
    """Uma imagem por peça, para conferir a forma sem abrir o site."""
    os.makedirs(pasta, exist_ok=True)
    cena = bpy.context.scene
    cena.render.engine = 'CYCLES'
    cena.cycles.samples = 24
    cena.cycles.use_denoising = True
    cena.render.resolution_x, cena.render.resolution_y = 1000, 700
    mundo = bpy.data.worlds.new('ceu')
    mundo.use_nodes = True
    mundo.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.72, 1, 1)
    mundo.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    cena.world = mundo
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy = 3.5
    sol.data.angle = 0.05
    sol.rotation_euler = (math.radians(50), 0, math.radians(35))
    cena.collection.objects.link(sol)
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.lens = 60
    cena.collection.objects.link(camera)
    cena.camera = camera
    chao = bpy.data.objects.new('chao', bpy.data.meshes.new('chao'))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=80)
    bm.to_mesh(chao.data)
    bm.free()
    chao.data.materials.append(material('chao', 0x5d9644, 1))
    cena.collection.objects.link(chao)
    grupos = {'Casa': ['Casa', 'Telhado']}
    for nome in ('Casa', 'Painel', 'Poste', 'Luminaria', 'ArvoreA', 'ArvoreB', 'Sebes', 'Moita', 'Carro', 'Vizinha'):
        mostrar = set(grupos.get(nome, [nome]))
        caixa_min, caixa_max = Vector((1e9,) * 3), Vector((-1e9,) * 3)
        for objeto in cena.objects:
            if objeto.type != 'MESH' or objeto is chao:
                continue
            raiz = objeto
            while raiz.parent:
                raiz = raiz.parent
            objeto.hide_render = raiz.name not in mostrar
            if not objeto.hide_render:
                for canto in objeto.bound_box:
                    ponto = objeto.matrix_world @ Vector(canto)
                    caixa_min = Vector(map(min, caixa_min, ponto))
                    caixa_max = Vector(map(max, caixa_max, ponto))
        bpy.context.view_layer.update()
        centro = (caixa_min + caixa_max) / 2
        raio = (caixa_max - caixa_min).length / 2
        direcao = Vector((-0.55, -1, 0.42)).normalized()
        camera.location = centro + direcao * raio * 3.4
        camera.rotation_euler = (centro - camera.location).to_track_quat('-Z', 'Y').to_euler()
        cena.render.filepath = os.path.join(pasta, nome + '.png')
        bpy.ops.render.render(write_still=True)


def principal():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = materiais()
    fazer_casa(m)
    fazer_painel(m)
    fazer_poste(m)
    fazer_jardim(m)
    fazer_carro(m)
    fazer_vizinha(m)
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=SAIDA,
        export_format='GLB',
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_vertex_color='MATERIAL',
        export_all_vertex_colors=False,
        export_draco_mesh_compression_enable=False,
    )
    # Deixa o arquivo mais leve para baixar (scripts/enxugar.py explica o que muda)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from enxugar import enxugar

    enxugar(SAIDA)
    print(f'Modelos em {SAIDA}: {os.path.getsize(SAIDA) / 1024:.0f} KB')
    if PREVIA:
        previa(PREVIA)


principal()
