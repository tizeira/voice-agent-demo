import { useRef, useState } from "react";
import { useElevenLabs } from "../hooks/useElevenLabs";
import { useChat } from "../hooks/useChat";
import VoiceVisualizer from "./VoiceVisualizer";

const CLARA_AGENT_ID = import.meta.env.VITE_CLARA_AGENT_ID || 'default-agent-id';

export const UI = ({ hidden, cameraZoomed, setCameraZoomed, ...props }) => {
  const input = useRef();
  
  // ElevenLabs voice integration
  const {
    status,
    isConnected,
    isConnecting,
    isAgentSpeaking,
    error,
    volume,
    startConversation,
    stopConversation,
    setVolume,
    canStart,
    canStop
  } = useElevenLabs(CLARA_AGENT_ID);

  // Original chat functionality as fallback
  const { chat, loading, message } = useChat();

  const handleStartConversation = async () => {
    try {
      await startConversation({
        connectionType: 'websocket',
        autoReconnect: false // Evitar auto-reconexión automática
      });
    } catch (error) {
      console.error('Error starting conversation:', error);
    }
  };

  const handleStopConversation = async () => {
    await stopConversation();
  };

  // Original chat function as fallback
  const sendMessage = () => {
    const text = input.current.value;
    if (!loading && !message) {
      chat(text);
      input.current.value = "";
    }
  };
  if (hidden) {
    return null;
  }

  return (
    <>
      <div className="fixed top-0 left-0 right-0 bottom-0 z-10 flex justify-between p-4 flex-col pointer-events-none">
        <div className="self-start backdrop-blur-xl bg-white/10 border border-white/20 p-6 rounded-2xl shadow-2xl">
          <h1 className="font-bold text-2xl text-white drop-shadow-lg">Clara</h1>
          <p className="text-white/80 text-sm font-medium">Asistente Skin Care Beta</p>
          
          {/* Estado de conexión */}
          <div className="flex items-center gap-2 mt-3">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : isConnecting ? 'bg-yellow-400 animate-pulse' : error ? 'bg-red-400' : 'bg-gray-400'}`} />
            <span className="text-white/70 text-xs">
              {isConnected ? (isAgentSpeaking ? 'Clara está hablando...' : 'Clara te escucha') :
               isConnecting ? 'Conectando...' :
               error ? 'Error de conexión' : 'Desconectada'}
            </span>
          </div>
          
          {/* Visualizador de voz */}
          {isConnected && (
            <div className="mt-3">
              <VoiceVisualizer 
                isActive={isAgentSpeaking}
                type="wave"
                className="opacity-80"
              />
            </div>
          )}
          
          {/* Mostrar errores */}
          {error && (
            <div className="mt-2 text-red-300 text-xs bg-red-500/10 p-2 rounded">
              {error}
            </div>
          )}
        </div>
        <div className="w-full flex flex-col items-end justify-center gap-4">
          <button
            onClick={() => setCameraZoomed(!cameraZoomed)}
            className="pointer-events-auto backdrop-blur-xl bg-black/20 hover:bg-black/30 border border-white/20 text-white p-4 rounded-2xl transition-all duration-200 hover:scale-105 shadow-lg"
          >
            {cameraZoomed ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM13.5 10.5h-6"
                />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6"
                />
              </svg>
            )}
          </button>
          <button
            onClick={() => {
              const body = document.querySelector("body");
              if (body.classList.contains("greenScreen")) {
                body.classList.remove("greenScreen");
              } else {
                body.classList.add("greenScreen");
              }
            }}
            className="pointer-events-auto backdrop-blur-xl bg-black/20 hover:bg-black/30 border border-white/20 text-white p-4 rounded-2xl transition-all duration-200 hover:scale-105 shadow-lg"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-6 h-6"
            >
              <path
                strokeLinecap="round"
                d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z"
              />
            </svg>
          </button>
        </div>
        <div className="flex items-center gap-3 pointer-events-auto max-w-screen-sm w-full mx-auto">
          {/* Botón principal de conversación por voz */}
          <button
            onClick={isConnected ? handleStopConversation : handleStartConversation}
            disabled={isConnecting}
            className={`backdrop-blur-xl bg-white/10 border border-white/20 text-white p-4 px-6 font-medium rounded-2xl transition-all duration-200 shadow-lg ${
              isConnected 
                ? 'hover:bg-red-500/30 border-red-400/30 hover:scale-105'
                : canStart
                ? 'hover:bg-green-500/30 border-green-400/30 hover:scale-105'
                : 'cursor-not-allowed opacity-40'
            }`}
          >
            {isConnecting ? (
              <>
                <div className="inline-block w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Conectando...
              </>
            ) : isConnected ? (
              <>
                🔴 Colgar
              </>
            ) : (
              <>
                📞 Llamar a Clara
              </>
            )}
          </button>

          {/* Chat input como fallback */}
          <input
            className="flex-1 placeholder:text-white/50 text-white p-4 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 focus:outline-none focus:ring-2 focus:ring-white/30 focus:border-transparent transition-all duration-200 shadow-lg"
            placeholder="O escribe tu mensaje..."
            ref={input}
            disabled={isConnected} // Deshabilitar cuando está en conversación de voz
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                sendMessage();
              }
            }}
          />

          <button
            disabled={loading || message || isConnected}
            onClick={sendMessage}
            className={`backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white p-4 px-6 font-medium rounded-2xl transition-all duration-200 shadow-lg ${
              loading || message || isConnected ? "cursor-not-allowed opacity-40" : "hover:scale-105"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
          
          {/* Control de volumen (solo cuando conectado) */}
          {isConnected && (
            <div className="flex items-center gap-2 backdrop-blur-xl bg-white/10 border border-white/20 p-3 rounded-2xl">
              <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.797l-4.797-3.835H2a1 1 0 01-1-1V8a1 1 0 011-1h1.586l4.797-3.835a1 1 0 011.617.797zM16.4 6.4a1 1 0 011.2 1.6 8 8 0 010 4.8 1 1 0 11-1.2-1.6 6 6 0 000-3.6z" clipRule="evenodd" />
              </svg>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-16 accent-white"
              />
              <span className="text-xs text-white/70">
                {Math.round(volume * 100)}%
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
