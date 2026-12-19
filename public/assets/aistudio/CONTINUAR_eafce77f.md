# Lectori · Entrega para la siguiente IA

Habla en español sencillo. El usuario quiere publicar ya todo lo aprobado y continuar la biblioteca por tandas. El ZIP incluye la carpeta Lectori con el proyecto completo y el historial incremental en Lectori.bundle. No contiene la clave ni necesita ElevenLabs para publicar.

## Primero publica
GitHub devolvió 401 en Codex. Con acceso autorizado a https://github.com/ilinper301-hue/Lectori.git clona main en una carpeta nueva junto al bundle. Desde ese clon ejecuta, comprobando cada resultado por separado

    git fetch origin main
    git bundle verify ../Lectori.bundle
    git fetch ../Lectori.bundle refs/heads/work
    git merge --ff-only FETCH_HEAD
    node --test tests/*.test.mjs
    git push origin HEAD:main

Base 8e2a9efd73bc02a0977b3b329aaed981808d3c0e. Entrega a4c5b43dd7770b32298052a88ab9278733da6b04. Si main avanzó por separado, revisa las diferencias y fusiona conservando ambos trabajos. Nunca fuerces el push. Si falta el bundle, compara la carpeta Lectori con la base y aplica solo las diferencias. No publiques los archivos de entrega en la web. Verifica main y GitHub Pages en https://ilinper301-hue.github.io/Lectori/ con sw.js lectori-v22 y audio/silabas/cha.wav. No borres datos locales. La versión interna sigue siendo 3.44. Pasaron 140 pruebas de Node antes de empaquetar.

## Después continúa
Lee CLAUDE.md, ESTADO.md, PLAN-DISENO.md y studio/README.md. 242 WAV instalados (29 letras originales, 5 sílabas H originales y 208 de B1). No regenerar ni sobrescribir lo aprobado. Quedan 73 sílabas en pendientes.csv. Después revisar palabras, textos, preguntas, instrucciones y letras largas en lista-audios.csv. Sus rutas MP3 son históricas, el estudio las convierte en WAV.

La voz guardada en ElevenLabs se llama Lectori B1. Buscarla por nombre en la cuenta y seleccionar su ID en ELEVENLABS_VOICE_ID o en el selector. Evitar el valor predeterminado Sara. Modelo eleven_v4, es, velocidad 1.0, femenina adulta peninsular, natural y clara. Mantener el final de las vocales. Usar ELEVENLABS_API_KEY solo como secreto privado del servidor. No pedir la clave en chat ni incluirla en archivos. El estudio usa Python 3 y FFmpeg. Ejecutar python3 studio/studio.py en el proyecto. El historial privado de tomas no viaja con Git. El inventario reconoce los WAV instalados.

Revisar las sugerencias fonéticas antes de gastar créditos. En particular, probar primero bra y pra con vibrante simple, sin vocal de apoyo. Para diptongos comprobar una sola emisión. Las vibrantes aprobadas salieron de recortar individualmente secuencias entre vocales con IPA /ɾ/ y /r/. No generalizar ese recorte. Reutilizar audios idénticos cuando proceda. El usuario revisa un MP3 por grupos y un ZIP de WAV. Generar solo con autorización y aprobar solo tras su escucha. Para instalar ejecutar python3 studio/studio.py instalar, verificar AUDL, sw.js y pruebas. Evitar mezclar versiones en caché. Sin cambios de diseño, orden o progreso.
