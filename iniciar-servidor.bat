@echo off
cd /d "%~dp0"
if not exist node_modules ( call npm install )
rem Opcional: restringir quien puede conectarse (tu pagina de Vercel):
rem set ALLOWED_ORIGINS=https://tu-proyecto.vercel.app
echo Servidor en http://localhost:3000  (datos en la carpeta data)
node server.js
pause
