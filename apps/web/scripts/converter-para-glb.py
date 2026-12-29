"""
Etapa 1 do pipeline-3d.mjs: abre um .blend, .fbx ou .obj no Blender e exporta .glb,
com os materiais, as texturas embutidas e os nomes e a hierarquia dos objetos.

Quem chama é o pipeline-3d.mjs. Para rodar à mão:
blender --background --factory-startup --disable-autoexec \
    --python converter-para-glb.py -- entrada.fbx saida.glb avisos.json

Os scripts guardados dentro de um .blend não rodam (--disable-autoexec): o
arquivo vem da internet.
"""

import json
import sys
from pathlib import Path

import bpy

entrada, saida, arquivo_de_avisos = (
    Path(item).resolve() for item in sys.argv[sys.argv.index("--") + 1 :]
)
formato = entrada.suffix.lower()
avisos = []


def abrir():
    if formato == ".blend":
        bpy.ops.wm.open_mainfile(filepath=str(entrada), load_ui=False)
        return
    # A cena de fábrica tem um cubo, uma luz e uma câmera.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if formato == ".fbx":
        bpy.ops.import_scene.fbx(filepath=str(entrada), use_image_search=True)
    elif formato == ".obj":
        bpy.ops.wm.obj_import(filepath=str(entrada))
    else:
        raise ValueError(f"Formato não aceito: {formato}")


def faltando():
    return [
        imagem
        for imagem in bpy.data.images
        if imagem.source == "FILE"
        and not imagem.packed_file
        and not Path(bpy.path.abspath(imagem.filepath)).is_file()
    ]


def achar_texturas():
    """O .zip do Sketchfab traz o modelo em source/ e as imagens em textures/, ao lado."""
    pastas = [
        entrada.parent,
        entrada.parent / "textures",
        entrada.parent.parent / "textures",
    ]
    for pasta in pastas:
        if not faltando():
            return
        if pasta.is_dir():
            # Compara só o nome do arquivo: o caminho gravado é do computador do autor.
            arquivos = {item.name.lower(): item for item in pasta.iterdir() if item.is_file()}
            for imagem in faltando():
                nome = imagem.filepath.replace("\\", "/").rsplit("/", 1)[-1].lower()
                if nome in arquivos:
                    imagem.filepath = str(arquivos[nome])
                    imagem.reload()
    for imagem in faltando():
        avisos.append(f"textura não encontrada: {imagem.name} ({imagem.filepath})")


abrir()
achar_texturas()

# O que o autor escondeu do render (moldes, cortes, rascunhos) não é parte do carro.
escondidos = [
    objeto.name
    for objeto in bpy.context.scene.objects
    if objeto.hide_render and objeto.type == "MESH"
]
if escondidos:
    avisos.append(f"fora do .glb, escondidos do render no arquivo: {', '.join(escondidos)}")

bpy.ops.export_scene.gltf(
    filepath=str(saida),
    export_format="GLB",
    use_renderable=True,
    # Espelhamento e subdivisão viram malha de verdade, como aparecem no Blender.
    export_apply=formato == ".blend",
    export_yup=True,
    export_extras=True,
    export_cameras=False,
    export_lights=False,
)

arquivo_de_avisos.write_text(json.dumps(avisos, ensure_ascii=False), encoding="utf-8")
