import React, { createContext, useContext } from 'react';
import { useElevenLabs } from '../hooks/useElevenLabs';

// Obtener CLARA_AGENT_ID de las variables de entorno
const CLARA_AGENT_ID = import.meta.env.VITE_CLARA_AGENT_ID || 'default-agent-id';

// Crear el contexto
const ElevenLabsContext = createContext(null);

// Provider que envuelve la aplicación
export function ElevenLabsProvider({ children }) {
  // Una única instancia del hook para toda la aplicación
  const elevenLabsState = useElevenLabs(CLARA_AGENT_ID);
  
  return (
    <ElevenLabsContext.Provider value={elevenLabsState}>
      {children}
    </ElevenLabsContext.Provider>
  );
}

// Hook personalizado para usar el contexto
export function useElevenLabsContext() {
  const context = useContext(ElevenLabsContext);
  
  if (!context) {
    throw new Error('useElevenLabsContext must be used within ElevenLabsProvider');
  }
  
  return context;
}