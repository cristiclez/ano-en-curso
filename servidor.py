"""Servidor local para ver el organizador en el navegador.

Uso: python servidor.py   →  abre http://localhost:5500
Para apagarlo: Ctrl + C en la terminal.

Le dice al navegador que no guarde copias viejas, así siempre
ves la última versión de los cambios.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os

PUERTO = 5500


class SinCopiasViejas(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.webmanifest': 'application/manifest+json',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f'Tu organizador está en http://localhost:{PUERTO}  (Ctrl + C para apagar)')
    ThreadingHTTPServer(('localhost', PUERTO), SinCopiasViejas).serve_forever()
