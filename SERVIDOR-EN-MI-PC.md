# Servidor y base de datos en tu PC (con la página en Vercel)

Vercel solo aloja la parte visual. El servidor online (WebSocket) y los perfiles
(`data/players.json`) corren en tu PC. Para que la página de Vercel llegue a tu PC
necesitás un **túnel** con dirección HTTPS pública.

## 1. Arrancar el servidor
- Windows: doble clic en `iniciar-servidor.bat`
- Mac/Linux: `./iniciar-servidor.sh`

Comprobá en el navegador: http://localhost:3000/health debe decir `ok`.

## 2. Abrir un túnel (elegí uno)
| Opción | Comando | Dirección |
|---|---|---|
| Tailscale Funnel | `tailscale funnel 3000` | fija (`https://tu-pc.tailnet.ts.net`) |
| ngrok (dominio gratis fijo) | `ngrok http --url=TU-DOMINIO.ngrok-free.app 3000` | fija |
| Cloudflare rápido | `cloudflared tunnel --url http://localhost:3000` | cambia cada vez |

## 3. Decirle a la página dónde está tu PC
- Más cómodo: abrí tu página de Vercel con `?server=`, por ejemplo
  `https://tu-proyecto.vercel.app/?server=https://tu-pc.tailnet.ts.net`
  (se guarda en el navegador).
- O en **Ajustes → Servidor** pegá la dirección.
- Para dejarlo fijo para todos: editá `public/config.js` (`server: 'https://...'`) y volvé a subir a Vercel.

## Alternativa más simple
Si abrís directamente la dirección del túnel, el servidor entrega la página completa
y no necesitás Vercel ni configurar nada.

## Opciones del servidor (variables de entorno)
- `PORT` (por defecto 3000)
- `DATA_DIR` carpeta de datos (por defecto `./data`)
- `ALLOWED_ORIGINS` lista separada por comas, p. ej. `https://tu-proyecto.vercel.app`.
  Si se define, solo esas páginas pueden conectarse. Si no, cualquiera.

## Ojo
- La PC tiene que estar encendida, con el servidor y el túnel corriendo.
- Hacé copias de `data/players.json`: ahí están perfiles, monedas y ranking.
- No cierres sesión de la PC ni la dejes dormir mientras se juega.
