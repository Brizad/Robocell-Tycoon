"""Entrega de la Fase 2 (guía del Laboratorio 2, secciones 5.11 y 5.13). Uso: npm run empaquetar (hace el build antes).

1. entrega/Grupo2_RoboCell_Fase2.zip: el contenido de dist/ (index.html en la raíz, rutas con /), con las 3 imágenes en img/.
   Máximo 5 MB porque Moodle lo limita (la guía permite 25 MB).
2. entrega/Grupo2_RoboCell_Fase2_completo.zip: modelos/, .agents/skills/, docs/, src/, test/, scripts/, analisis/ (sin .venv), public/,
   netlify/ (la función del contador público),
   README.md, PROMPTS.md, package.json e index.html, más los archivos que hacen falta para volver a construir el juego
   (package-lock.json, vite.config.js y netlify.toml). Sin node_modules, dist ni docs/mockups/ (referencias del diseño, muy pesadas).
   Las capturas PNG de docs/capturas/ van SOLO dentro de este ZIP como JPG de calidad 85 (mismo nombre y carpeta, extensión .jpg);
   si aun así pasa de 25 MB, también al 75 % de su tamaño. Las del repositorio no se tocan.
"""
import io
import os
import zipfile

from PIL import Image

raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
carpeta_entrega = os.path.join(raiz, 'entrega')
os.makedirs(carpeta_entrega, exist_ok=True)
MAX_MB_JUEGO = 5  # límite de Moodle
MAX_MB = 25
# mockups: las imágenes de referencia del diseño (docs/mockups/, 4,6 MB de PNG) no caben bajo los 25 MB junto con las capturas.
EXCLUIR = {'node_modules', 'dist', '__pycache__', '.git', 'tmp-capturas', '.venv', '.ipynb_checkpoints', 'mockups'}


def comprimir(salida, archivos, max_mb=MAX_MB, cabe_o_falla=True):
    """archivos: lista de (ruta en disco, ruta dentro del ZIP)."""
    if os.path.exists(salida):
        os.remove(salida)
    with zipfile.ZipFile(salida, 'w', zipfile.ZIP_DEFLATED) as z:
        for ruta, nombre, *datos in archivos:
            if datos:
                z.writestr(nombre, datos[0], compress_type=zipfile.ZIP_STORED)  # JPG ya comprimido
            else:
                z.write(ruta, nombre)
    mb = os.path.getsize(salida) / 1048576
    if not cabe_o_falla:
        return mb
    assert mb <= max_mb, f'{os.path.basename(salida)} pesa {mb:.2f} MB (máximo {max_mb} MB)'
    print(f'{os.path.relpath(salida, raiz)}: {len(archivos)} archivos, {mb:.3f} MB')
    return salida


def recorrer(carpeta):
    """Todos los archivos de una carpeta del proyecto (sin las carpetas excluidas), con su ruta relativa a la raíz."""
    base = os.path.join(raiz, carpeta)
    lista = []
    for actual, carpetas, archivos in os.walk(base):
        carpetas[:] = sorted(c for c in carpetas if c not in EXCLUIR)
        for a in sorted(archivos):
            ruta = os.path.join(actual, a)
            lista.append((ruta, os.path.relpath(ruta, raiz).replace(os.sep, '/')))
    return lista


# 1. Juego para el aula virtual: el contenido de dist/.
dist = os.path.join(raiz, 'dist')
assert os.path.isfile(os.path.join(dist, 'index.html')), 'Falta dist/index.html: ejecuta npm run build'
juego = []
for actual, _, archivos in os.walk(dist):
    for a in sorted(archivos):
        ruta = os.path.join(actual, a)
        juego.append((ruta, os.path.relpath(ruta, dist).replace(os.sep, '/')))
salida = comprimir(os.path.join(carpeta_entrega, 'Grupo2_RoboCell_Fase2.zip'), juego, MAX_MB_JUEGO)
with zipfile.ZipFile(salida) as z:
    assert 'index.html' in z.namelist(), 'index.html debe estar en la raíz del ZIP'
    # Imágenes del título y de la Ing. Rocío (GDD 19.15): van en img/ con rutas relativas.
    for imagen in ['img/fondo_inicio.webp', 'img/rocio_feliz.webp', 'img/rocio_preocupada.webp']:
        assert imagen in z.namelist(), f'falta {imagen} en el ZIP del juego'

# 2. Proyecto completo.
completo = []
for carpeta in ['modelos', os.path.join('.agents', 'skills'), 'docs', 'src', 'test', 'scripts', 'analisis', 'public', 'netlify']:
    assert os.path.isdir(os.path.join(raiz, carpeta)), f'falta la carpeta {carpeta}'
    completo += recorrer(carpeta)
for archivo in ['README.md', 'PROMPTS.md', 'package.json', 'index.html', 'package-lock.json', 'vite.config.js', 'netlify.toml']:
    ruta = os.path.join(raiz, archivo)
    assert os.path.isfile(ruta), f'falta {archivo}'
    completo.append((ruta, archivo))


def capturas_en_jpg(lista, escala):
    """Cambia cada PNG de docs/capturas/ por su JPG de calidad 85 (en memoria), con la escala dada (1 o 0,75)."""
    nueva = []
    for ruta, nombre in lista:
        if nombre.startswith('docs/capturas/') and nombre.lower().endswith('.png'):
            with Image.open(ruta) as im:
                im = im.convert('RGB')
                if escala != 1:
                    im = im.resize((round(im.width * escala), round(im.height * escala)), Image.LANCZOS)
                b = io.BytesIO()
                im.save(b, 'JPEG', quality=85, optimize=True)
            nueva.append((ruta, nombre[:-4] + '.jpg', b.getvalue()))
        else:
            nueva.append((ruta, nombre))
    return nueva


ruta_completo = os.path.join(carpeta_entrega, 'Grupo2_RoboCell_Fase2_completo.zip')
pngs = sum(1 for _, n in completo if n.startswith('docs/capturas/') and n.lower().endswith('.png'))
for escala in (1, 0.75):
    mb = comprimir(ruta_completo, capturas_en_jpg(completo, escala), cabe_o_falla=False)
    print(f'  capturas en JPG 85 al {escala:.0%}: {pngs} PNG convertidas, ZIP completo de {mb:.2f} MB')
    if mb <= MAX_MB:
        break
assert mb <= MAX_MB, f'Grupo2_RoboCell_Fase2_completo.zip pesa {mb:.2f} MB (máximo {MAX_MB} MB)'
print(f'{os.path.relpath(ruta_completo, raiz)}: {len(completo)} archivos, {mb:.3f} MB')
salida = ruta_completo
with zipfile.ZipFile(salida) as z:
    nombres = z.namelist()
    assert not any(n.startswith(('node_modules/', 'dist/')) for n in nombres), 'el ZIP completo no debe llevar node_modules ni dist'
    for necesario in ['docs/GDD.md', 'docs/arte.md', 'docs/modelo/automatas.md', 'docs/modelo/petri.md', 'docs/informe.md',
                      'docs/pruebas.md', '.agents/skills/ingeniero-sed/SKILL.md', 'modelos/petri/robocell.pnml', 'src/sed/celda.js',
                      # Fase 2 (guía 5.13)
                      'docs/modelo/markov.md', 'docs/log.md', '.agents/skills/ingeniero-estocastico/SKILL.md',
                      '.agents/skills/analista-procesos/SKILL.md', 'src/sed/markov.js', 'src/telemetria/registrador.js',
                      'src/telemetria/exportarXES.js', 'analisis/markov_validacion.py', 'analisis/resultados_python.json',
                      'analisis/mineria.py', 'public/img/fondo_inicio.webp', 'netlify/functions/estadisticas.mjs', 'src/contadorPublico.js', 'netlify/lib/ranking.mjs', 'netlify/lib/groserias.mjs', 'src/rankingPublico.js', 'src/escenas/Historia.js', 'analisis/mineria.ipynb', 'analisis/modelo_normativo.pnml', 'analisis/requirements.txt',
                      'analisis/logs/entrega/base.csv', 'analisis/logs/entrega/base.xes', 'analisis/logs/entrega/mejorado.csv',
                      'analisis/logs/entrega/mejorado.xes', 'analisis/salidas/mineria_resultados.json']:
        assert necesario in nombres, f'falta {necesario} en el ZIP completo'
    assert not any('/.venv/' in n or n.startswith('analisis/.venv') for n in nombres), 'el ZIP completo no debe llevar el entorno de Python'
