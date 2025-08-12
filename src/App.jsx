import { Loader } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Leva } from "leva";
import { useState } from "react";
import { Experience } from "./components/Experience";
import { UI } from "./components/UI";
import ErrorBoundary from "./components/ErrorBoundary";
import { ChatProvider } from "./hooks/useChat";
import { ElevenLabsProvider } from "./contexts/ElevenLabsContext";

function App() {
  const [cameraZoomed, setCameraZoomed] = useState(true);

  return (
    <ChatProvider>
      <ElevenLabsProvider>
        <ErrorBoundary>
          <Loader />
          <Leva hidden />
          <UI cameraZoomed={cameraZoomed} setCameraZoomed={setCameraZoomed} />
          <Canvas shadows camera={{ position: [0, 0, 1], fov: 30 }}>
            <Experience cameraZoomed={cameraZoomed} />
          </Canvas>
        </ErrorBoundary>
      </ElevenLabsProvider>
    </ChatProvider>
  );
}

export default App;
