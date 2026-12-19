# Lectori · Continuidad

## Al retomar

Responder en español, breve y con ahorro de tokens. Consultar solo los fragmentos necesarios. Evitar imprimir base64, inventarios completos o secretos. Comprobar la rama y los cambios posteriores antes de editar. Para diseño y otras funciones consultar ESTADO.md y PLAN-DISENO.md según la tarea.

[Lectori en GitHub Pages](https://ilinper301-hue.github.io/Lectori/) se publica desde main de ilinper301-hue/Lectori. Último cambio funcional confirmado en Pages, a66e3a5, caché lectori-v29. El último aviso fue que la ñ sonaba como w. Se corrigió y publicó. Falta la escucha del usuario en la app actualizada.

## Aprendizaje adaptativo · 3.47

Rama `aprendizaje-adaptativo`, basada en `3b07bf0`. Caché `lectori-v30`. Pendiente de publicación. La sesión diaria complementa «Aprender», que conserva el avance de nivel. En `index.html`, ajustar intervalos en `INT`, criterios en `observe` y selección en `dailyPick`. Ver `tests/adaptativo.test.mjs` y `tests/humo.py`. Comprobar la duración con niños a distintos niveles antes de ajustar el número de pasos. Sin cambios en audios ni ElevenLabs.

## Qué queda

Cero audios pendientes de generar. Hay 1.964 WAV mono a 24 kHz en audio/ y registrados en AUDL de index.html. Son 30 letras y dígrafos, 17 prolongadas, 286 sílabas, 38 instrucciones, 963 palabras, 315 textos y 315 preguntas.

Si se continúa con audio, conviene escuchar primero las prolongadas en las fichas y en la fusión. Compararlas con las letras normales desde los WAV actuales. Las prolongadas, instrucciones, palabras, textos y preguntas se integraron automáticamente sin revisión auditiva individual completa. No volver a generarlas en bloque. El usuario permite automatizar sin aprobación por toma. Para revisión manual prefiere lotes de 15 con controles independientes, texto visible y un solo audio sonando a la vez. Corregir únicamente las tomas señaladas.

## Decisiones de pronunciación

- Las 30 letras normales fueron aprobadas. La ñ C está en ny.wav y ny-largo.wav con la misma duración. La ficha usa sndL, que prioriza el archivo largo. Revisar ambos archivos cuando un sonido cambie entre actividades. El estudio y los HTML de prueba antiguos pueden conservar variantes descartadas.
- R suave C en aro y rr fuerte en ratón y perro. Conservar la distinción al leer palabras. LL comparte la Y aprobada sin e final. W B y X con final ks. En ha, he, hi, ho y hu se usan las vocales aprobadas. La h aislada explica el silencio.
- Aprobadas las 60 trabadas y los 13 diptongos. Bri B, gli A (gle + cli), ia, ie, io e iu con i vocálica. Se revisaron además los dos primeros lotes de directas y las cinco con h. Si se retoma el tercer lote, usar ye, ce, ke, ge, je, we, ze, re, li, mi, si, ni, di y fi. Hi ya está aprobada.

## Trabajo técnico

La referencia de lo publicado son los WAV versionados. Las tomas y selecciones de ../.lectori-studio son locales y pueden faltar en otro entorno. Consultar studio/README.md. ElevenLabs v4, voz Lectori B1 peninsular, velocidad 1, lectura natural para frases. Guardar ELEVENLABS_API_KEY solo en el entorno. studio/generar_pendientes.py omite destinos existentes e instala selecciones del estudio. Para correcciones puntuales comprobar la toma exacta y evitar sobrescribir otras aprobadas.

Al cambiar audio actualizar la versión de sw.js y AUDL si cambia el inventario. Ejecutar node --test tests/audio.test.mjs. Esa prueba pasó tras la corrección de ñ. La precarga incluye letras normales y sílabas. Los demás audios se guardan al reproducirlos. No se ha comprobado el catálogo completo sin conexión. Al publicar, integrar cambios remotos sin forzar y comprobar el flujo de Pages en GitHub Actions.
