"""Deixa o arquivo de modelos mais leve para baixar, sem mudar o que aparece na tela.

    python3 scripts/enxugar.py                  (regrava public/modelos/cena.glb)

O scripts/modelos.py já chama isto depois de exportar. O que muda no arquivo:
- as normais saem de três números de 32 bits para três bytes;
- a cor dos vértices sai de 32 para 16 bits por canal;
- as posições continuam em números de 32 bits, mas arredondadas para perto de 1 mm, o que faz a
  compressão do servidor (gzip) render bem mais.
O Three.js lê tudo direto (extensão KHR_mesh_quantization), sem decodificador à parte.
"""

import json
import os
import struct
import sys

import numpy as np

PADRAO = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'modelos', 'cena.glb')
TIPOS = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
QUANTOS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
GRADE = 1024  # posições em múltiplos de 1/1024 m


def enxugar(caminho=PADRAO):
    dados = open(caminho, 'rb').read()
    tamanho = struct.unpack_from('<I', dados, 12)[0]
    gltf = json.loads(dados[20 : 20 + tamanho])
    bruto = dados[20 + tamanho + 8 :]
    primitivas = [p for malha in gltf['meshes'] for p in malha['primitives']]
    papel = {}
    for p in primitivas:
        for nome, indice in p['attributes'].items():
            papel[indice] = nome

    novo = bytearray()
    vistas = []

    def guardar(corpo, antiga):
        vista = {'buffer': 0, 'byteOffset': len(novo), 'byteLength': len(corpo)}
        if 'target' in antiga:
            vista['target'] = antiga['target']
        novo.extend(corpo + b'\0' * (-len(corpo) % 4))
        vistas.append(vista)
        return vista

    for indice, acessor in enumerate(gltf['accessors']):
        antiga = gltf['bufferViews'][acessor['bufferView']]
        assert 'byteStride' not in antiga, 'o exportador não devia intercalar atributos'
        n = QUANTOS[acessor['type']]
        comeco = antiga.get('byteOffset', 0) + acessor.get('byteOffset', 0)
        valores = np.frombuffer(bruto, TIPOS[acessor['componentType']], acessor['count'] * n, comeco).reshape(-1, n)
        passo = None
        em_float = acessor['componentType'] == 5126
        if papel.get(indice) == 'NORMAL' and em_float:
            q = np.zeros((len(valores), 4), np.int8)  # 3 valores + 1 de enchimento: cada normal começa num múltiplo de 4
            q[:, :3] = np.round(np.clip(valores, -1, 1) * 127)
            valores, passo = q, 4
            acessor.update(componentType=5120, normalized=True)
        elif papel.get(indice) == 'COLOR_0' and em_float:
            q = np.zeros((len(valores), 4), np.uint16)
            q[:, :n] = np.round(np.clip(valores, 0, 1) * 65535)
            if n == 3:
                q[:, 3] = 65535
            valores, passo = q, 8
            acessor.update(componentType=5123, normalized=True)
        elif papel.get(indice) == 'POSITION' and em_float:
            valores = (np.round(valores * GRADE) / GRADE).astype(np.float32)
            acessor['min'] = [float(v) for v in valores.min(axis=0)]
            acessor['max'] = [float(v) for v in valores.max(axis=0)]
        vista = guardar(valores.tobytes(), antiga)
        if passo:
            vista['byteStride'] = passo
        acessor['bufferView'] = len(vistas) - 1
        acessor.pop('byteOffset', None)

    # As imagens (texturas) moram no mesmo bloco: vão junto, sem mexer
    for imagem in gltf.get('images', []):
        if 'bufferView' in imagem:
            antiga = gltf['bufferViews'][imagem['bufferView']]
            comeco = antiga.get('byteOffset', 0)
            guardar(bruto[comeco : comeco + antiga['byteLength']], {})
            imagem['bufferView'] = len(vistas) - 1

    gltf['bufferViews'] = vistas
    gltf['buffers'] = [{'byteLength': len(novo)}]
    for chave in ('extensionsUsed', 'extensionsRequired'):
        gltf[chave] = sorted({*gltf.get(chave, []), 'KHR_mesh_quantization'})
    texto = json.dumps(gltf, separators=(',', ':')).encode()
    texto += b' ' * (-len(texto) % 4)
    with open(caminho, 'wb') as arquivo:
        arquivo.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(texto) + 8 + len(novo)))
        arquivo.write(struct.pack('<I4s', len(texto), b'JSON') + texto)
        arquivo.write(struct.pack('<I4s', len(novo), b'BIN\0') + bytes(novo))
    return len(dados), os.path.getsize(caminho)


if __name__ == '__main__':
    antes, depois = enxugar(sys.argv[1] if len(sys.argv) > 1 else PADRAO)
    print(f'{antes / 1024:.0f} KB → {depois / 1024:.0f} KB')
