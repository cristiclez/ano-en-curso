"""Genera los iconos de la app: granate con «27» en serif cursiva crema.

Uso (desde la carpeta del proyecto):  python iconos/generar_iconos.py
Necesita Pillow y que python.exe esté permitido en el «Acceso controlado
a carpetas» de Windows (si no, no puede guardar dentro de Documentos).
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

destino = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
destino.mkdir(parents=True, exist_ok=True)

GRANATE = (122, 38, 56)
CREMA = (251, 247, 240)
FUENTE = r"C:\Windows\Fonts\georgiai.ttf"
ESCALA = 4  # se dibuja grande y se reduce: bordes suaves


def icono(tam, redondeado, zona=1.0):
    t = tam * ESCALA
    img = Image.new("RGBA", (t, t), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if redondeado:
        d.rounded_rectangle([0, 0, t - 1, t - 1], radius=int(t * 0.22), fill=GRANATE)
    else:
        d.rectangle([0, 0, t, t], fill=GRANATE)

    # Cuadrícula suave, como el fondo de la app (en otra capa, para que se mezcle)
    capa = Image.new("RGBA", (t, t), (0, 0, 0, 0))
    dc = ImageDraw.Draw(capa)
    paso = t // 8
    for i in range(1, 8):
        color = (255, 255, 255, 16)
        dc.line([(i * paso, 0), (i * paso, t)], fill=color, width=max(1, t // 300))
        dc.line([(0, i * paso), (t, i * paso)], fill=color, width=max(1, t // 300))
    mascara = img.getchannel("A")
    capa.putalpha(Image.composite(capa.getchannel("A"), Image.new("L", (t, t), 0), mascara))
    img = Image.alpha_composite(img, capa)
    d = ImageDraw.Draw(img)

    fuente = ImageFont.truetype(FUENTE, int(t * 0.50 * zona))
    caja = d.textbbox((0, 0), "27", font=fuente)
    ancho, alto = caja[2] - caja[0], caja[3] - caja[1]
    x = (t - ancho) / 2 - caja[0]
    y = (t - alto) / 2 - caja[1] - t * 0.05 * zona
    d.text((x, y), "27", font=fuente, fill=CREMA)

    # Rayita debajo, como un subrayado a mano
    rw, ry, grosor = t * 0.30 * zona, t / 2 + alto / 2 + t * 0.04 * zona, max(2, int(t * 0.022 * zona))
    d.rounded_rectangle([t / 2 - rw / 2, ry, t / 2 + rw / 2, ry + grosor], radius=grosor // 2, fill=CREMA + (200,))

    return img.resize((tam, tam), Image.LANCZOS)


icono(192, True).save(destino / "icono-192.png")
icono(512, True).save(destino / "icono-512.png")
icono(512, False, zona=0.78).save(destino / "icono-maskable-512.png")   # Android recorta en círculo
icono(180, False).convert("RGB").save(destino / "apple-touch-icon.png")  # iPhone redondea él solo
icono(64, True).save(destino / "favicon.png")
print("ok")
