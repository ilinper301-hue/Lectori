# Lectori Audio Studio

Herramienta privada para preparar audios. Necesitas Python 3.10 o posterior y FFmpeg. Desde la carpeta Lectori ejecuta

```sh
python3 studio/studio.py
```

En el navegador del mismo equipo abre `http://127.0.0.1:8765`. El servidor acepta solo esa dirección. En la nube usa el navegador del escritorio de esa máquina. Las tomas y aprobaciones se guardan en la carpeta hermana `.lectori-studio`, fuera del repositorio. Usa una carpeta de trabajo privada y conserva una copia antes de cambiar de entorno.

## Primera prueba

1. Sin clave puedes escuchar los originales y subir WAV o MP3 de hasta 32 MB y cinco minutos.
2. Para generar, configura el secreto `ELEVENLABS_API_KEY` en el entorno del servidor para `api.elevenlabs.io`, con permiso de síntesis y, si usas el selector, lectura de voces. Reinicia el servidor. Nunca pegues la clave en el campo de voz.
3. Sara Martin – Gentle and Layered está preseleccionada. Pulsa **Cargar voces** si quieres cambiarla. También puedes indicar su ID o definir `ELEVENLABS_VOICE_ID`.
4. Prueba **Generar fonética** en ra y rra, luego en pero y perro. La convención de la voz es r simple y rr múltiple, distinta del AFI académico. El editor añade las barras y comillas. Ajusta la velocidad según la toma. Las letras aisladas, diptongos y consonantes largas requieren especial revisión. Para h se explica el silencio.
5. Compara con **Generar natural**. La edición fonética solo afecta a la generación individual. Hay sugerencias para las sílabas, letras y algunas palabras. En el resto de palabras puedes escribir tu propia transcripción. Los textos, preguntas e instrucciones usan lectura natural.
6. Comprueba el texto antes de confirmar el gasto. Los caracteres son orientativos. Solo aparece coste si lo comunica la API. Repetir una toma idéntica requiere marcar la casilla. Los lotes procesan hasta diez pendientes en orden y conservan cada resultado antes de continuar. Si falla la red o la conversión, comprueba el historial de ElevenLabs antes de reintentar.
7. Aprueba una toma por entrada. Escucha el principio y el final tras la normalización de pico y el recorte de silencio. Comprueba especialmente que se conserva la articulación. Las tomas se guardan en WAV mono a 24 kHz.

## Incorporar la selección

Con el servidor detenido y el repositorio limpio, ejecuta

```sh
python3 studio/studio.py instalar
node --test tests/*.test.mjs
```

La orden copia todas las tomas aprobadas a audio/, reemplaza los originales seleccionados, actualiza AUDL e incrementa la versión de caché si cambia algún audio. Los originales sustituidos quedan también en archivos .bak identificados por su hash en la carpeta privada. Revisa los cambios con Git antes de publicar. Quitar una aprobación afecta a futuras instalaciones. Para recuperar un original ya instalado, usa el historial de Git o vuelve a importar su copia. Las aprobaciones siguen activas hasta retirarlas.

Para probar el estudio sin consumir créditos ejecuta `python3 studio/test_studio.py` con Playwright, Chromium y FFmpeg. La prueba usa una carpeta temporal.
