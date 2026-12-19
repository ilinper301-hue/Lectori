# Lectori · Continuación de audio

Referencia en main a partir de ff32e36. Comprueba los cambios posteriores antes de editar.

## Siguiente paso

Revisar las 30 muestras B1 de [letras y dígrafos](https://ilinper301-hue.github.io/Lectori/revisar-letras.html) en Chrome para Android. Se comprobó la reproducción local en Chromium. Falta la valoración auditiva. Las marcas se pierden al recargar o cerrar. Copiar la lista antes de salir.

- Si hay correcciones, trabajar solo esas tomas y conservar el resto. Si se aprueban, integrar las aprobadas en la app y verificar la reproducción sin conexión.
- Los WAV están incrustados en el objeto data de revisar-letras.html. Extraerlos con código sin imprimir la línea. La app tiene 29 WAV en audio/letras. Usa ny.wav para ñ y aún no tiene rr.wav. Revisar el mapeo de index.html, el tratamiento de la h muda y la precarga de sw.js (lectori-v24) antes de sustituir archivos.
- Hay 213 WAV en audio/silabas. Según ESTADO.md quedan 60 trabadas y 13 diptongos de 286. Conservar las sílabas aprobadas.

## Criterios de voz

ElevenLabs v4, voz femenina peninsular Lectori B1, velocidad 1,0. Seleccionarla expresamente en el estudio. Dicción clara, natural y adecuada para niños. Evitar el tono insinuante, la aceleración y los finales recortados. Enseñar el sonido de la letra. Para las vibrantes se eligió la segunda pareja extraída entre vocales. En los ejercicios distinguir r simple /ɾ/ y rr múltiple /r/. Respetar la vibrante fuerte inicial en palabras. Consultar studio/README.md si hace falta generar. Mantener la clave fuera del cliente y del repositorio.

## Trabajo por tandas

Responder en español sencillo y breve. Revisar solo los archivos y fragmentos necesarios. Resumir resultados de pruebas y evitar volcar audio, base64 o registros completos. Reutilizar tomas y generar solo lo pendiente. Probar cada cambio y actualizar este resumen al cerrar la fase.
