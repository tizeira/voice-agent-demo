Basándome en la documentación disponible, puedo proporcionar información sobre las especificaciones de audio de ElevenLabs, aunque la información específica sobre user_audio_chunk no está completamente detallada en los documentos disponibles.

Especificaciones de Audio de ElevenLabs
Formatos de Audio Soportados (Salida)
MP3:

Frecuencias de muestreo: 22.05kHz - 44.1kHz
Bitrates: 32kbps - 192kbps
Específicamente: 22.05kHz @ 32kbps y 44.1kHz @ 32kbps, 64kbps, 96kbps, 128kbps, 192kbps
1
PCM (S16LE):

Frecuencias de muestreo: 16kHz - 44.1kHz
Bitrates: 8kHz, 16kHz, 22.05kHz, 24kHz, 44.1kHz, 48kHz
Profundidad: 16-bit
μ-law:

Frecuencia de muestreo: 8kHz
Optimizado para aplicaciones de telefonía
A-law:

Frecuencia de muestreo: 8kHz
Optimizado para aplicaciones de telefonía
Opus:

Frecuencia de muestreo: 48kHz
Bitrates: 32kbps - 192kbps
Especificaciones para Conversational AI
Para integraciones específicas como Genesys, los agentes de ElevenLabs requieren:

Formato de entrada de audio del usuario:

Configurado a μ-law 8000 Hz en Agent Settings → Advanced
2
Formato de salida TTS:

Configurado a μ-law 8000 Hz en Agent Settings → Voice
Para user_audio_chunk en WebSocket
Aunque no se especifica exactamente el formato esperado para user_audio_chunk en los documentos disponibles, basándome en los ejemplos de WebSocket, el audio se envía codificado en base64
3
.

I can't find the specific technical specifications for the exact format expected for user_audio_chunk parameter in the available documents. Para obtener las especificaciones exactas del formato de user_audio_chunk (frecuencia de muestreo, codificación, etc.), recomiendo consultar directamente la documentación de la API de WebSocket o contactar al soporte técnico de ElevenLabs.