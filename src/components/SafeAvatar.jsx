import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { button, useControls } from "leva";
import React, { useEffect, useRef, useState } from "react";

import * as THREE from "three";
import { useElevenLabsContext } from "../contexts/ElevenLabsContext";
import { useChat } from "../hooks/useChat";

const facialExpressions = {
  default: {},
  smile: {
    browInnerUp: 0.17,
    eyeSquintLeft: 0.4,
    eyeSquintRight: 0.44,
    noseSneerLeft: 0.1700000727403593,
    noseSneerRight: 0.17,
    mouthLeft: 0.03,
    mouthSmileLeft: 0.64,
    mouthSmileRight: 0.64,
  },
  sad: {
    browInnerUp: 0.19,
    browDownLeft: 0.41,
    browDownRight: 0.41,
    eyeSquintLeft: 0.4,
    eyeSquintRight: 0.44,
    mouthLeft: 0.03,
    mouthFrownLeft: 0.64,
    mouthFrownRight: 0.64,
  },
  angry: {
    browDownLeft: 0.5,
    browDownRight: 0.5,
    eyeSquintLeft: 0.6,
    eyeSquintRight: 0.6,
    jawForward: 0.3,
    mouthShrugLower: 0.3,
  },
  surprised: {
    browInnerUp: 0.6,
    browOuterUpLeft: 0.5,
    browOuterUpRight: 0.5,
    eyeWideLeft: 0.8,
    eyeWideRight: 0.8,
    jawOpen: 0.4,
    mouthFunnel: 0.4,
  },
};

let setupMode = false;

// 🎯 ANIMATION SYSTEM ISOLATION SOLUTION:
// Problem: Multiple animation systems (facial expressions at 60fps + lip-sync at 15fps) 
// were conflicting on overlapping morphTargets, causing lip-sync to malfunction.
// 
// Solution: During speech (isAgentSpeaking = true):
// 1. Reserve mouth morphTargets exclusively for lip-sync
// 2. Apply same 15fps throttling to all facial animations  
// 3. Use consistent lerp speed (0.08) for smooth transitions
// 4. Allow eye/brow expressions to continue normally

// MorphTargets reservados para lip-sync durante el habla
const MOUTH_MORPH_TARGETS = [
  'jawOpen',
  'viseme_PP', 'viseme_aa', 'viseme_O', 'viseme_I',
  'mouthLeft', 'mouthSmileLeft', 'mouthSmileRight',
  'mouthFrownLeft', 'mouthFrownRight', 'mouthShrugLower', 'mouthFunnel'
];

export function SafeAvatar(props) {
  const { nodes, materials, scene } = useGLTF("/models/clara.glb");

  // Validar carga del modelo
  if (!nodes || !materials) {
    console.warn('Clara: Model not loaded properly, using fallback');
    return (
      <group {...props}>
        <mesh position={[0, 1, 0]}>
          <sphereGeometry args={[0.3]} />
          <meshStandardMaterial color="#ffb6c1" />
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.2, 0.3, 1]} />
          <meshStandardMaterial color="#ff69b4" />
        </mesh>
      </group>
    );
  }

  // 🎯 SISTEMA UNIFICADO: ElevenLabs con Lip Sync integrado - usando contexto compartido
  const { 
    isConnected,
    isAgentSpeaking,
    voiceSpectrum,
    mouthOpen,
    consonantStrength,
    vowelMidStrength,
    vowelOpenStrength,
    error
  } = useElevenLabsContext();
  
  // Debug: Log valores recibidos en SafeAvatar
  useEffect(() => {
    // Log cuando Clara empieza/para de hablar
    console.log(`[SafeAvatar] State - isAgentSpeaking: ${isAgentSpeaking}, voiceSpectrum: ${voiceSpectrum?.toFixed(3) || '0'}`);
  }, [isAgentSpeaking]);
  
  // Debug: Log morphTargets disponibles (solo una vez)
  useEffect(() => {
    const morphTargets = new Set();
    [nodes.EyeLeft, nodes.EyeRight, nodes.Wolf3D_Head, nodes.Wolf3D_Teeth].forEach(node => {
      if (node?.morphTargetDictionary) {
        Object.keys(node.morphTargetDictionary).forEach(key => morphTargets.add(key));
      }
    });
    console.log('[SafeAvatar] Available morphTargets:', Array.from(morphTargets).sort());
  }, [nodes]);
  
  useEffect(() => {
    // Log periódico cuando hay actividad de voz
    if (voiceSpectrum > 0.01) {
      console.log(`[SafeAvatar] Voice Activity - spectrum: ${voiceSpectrum.toFixed(3)}, mouthOpen: ${mouthOpen.toFixed(2)}, consonant: ${consonantStrength.toFixed(2)}, vowelMid: ${vowelMidStrength.toFixed(2)}, vowelOpen: ${vowelOpenStrength.toFixed(2)}`);
    }
  }, [voiceSpectrum]);
  
  // Chat tradicional (fallback)
  const { message, onMessagePlayed } = useChat();
  const [chatAudio, setChatAudio] = useState();
  const [lipsync, setLipsync] = useState();

  // Reaccionar a la conversación de voz (ElevenLabs con Lip Sync integrado)
  useEffect(() => {
    // FIX: No depender de isConnected local, usar isAgentSpeaking o voiceSpectrum
    if (isAgentSpeaking || voiceSpectrum > 0.01) {
      // Clara está hablando por voz - Voice Spectrum manejará el lipsync
      const talkingOptions = ["Talking_0", "Talking_1"];
      const randomTalking = talkingOptions[Math.floor(Math.random() * talkingOptions.length)];
      setAnimation(randomTalking);
      setFacialExpression("smile");
    } else {
      // Clara está escuchando o inactiva
      setAnimation("Idle");
      setFacialExpression("default");
    }
  }, [isAgentSpeaking, voiceSpectrum]);

  // Reaccionar al chat tradicional (solo cuando no está en modo voz)
  useEffect(() => {
    // FIX: Usar voiceSpectrum para detectar si hay conversación activa
    if (isAgentSpeaking || voiceSpectrum > 0) return; // Prioridad a la conversación de voz

    if (!message) {
      setAnimation("Idle");
      setFacialExpression("default");
      return;
    }
    
    // Usar el sistema original para mensajes de texto
    setAnimation(message.animation || "Talking_0");
    setFacialExpression(message.facialExpression || "smile");
    setLipsync(message.lipsync);
    
    if (message.audio) {
      const audioElement = new Audio("data:audio/mp3;base64," + message.audio);
      audioElement.play();
      setChatAudio(audioElement);
      audioElement.onended = onMessagePlayed;
    }
  }, [message, isConnected, onMessagePlayed]);

  const { animations } = useGLTF("/models/animations.glb");

  const group = useRef();
  const { actions, mixer } = useAnimations(animations, group);
  const [animation, setAnimation] = useState(
    animations.find((a) => a.name === "Idle") ? "Idle" : animations[0]?.name || "default"
  );

  useEffect(() => {
    if (actions[animation]) {
      actions[animation]
        .reset()
        .fadeIn(mixer.stats.actions.inUse === 0 ? 0 : 0.5)
        .play();
      return () => actions[animation].fadeOut(0.5);
    }
  }, [animation, actions, mixer.stats.actions.inUse]);

  const lerpMorphTarget = (target, value, speed = 0.1) => {
    // Aplicar a todos los nodos que tengan el morph target
    const nodesToCheck = [
      nodes.EyeLeft,
      nodes.EyeRight, 
      nodes.Wolf3D_Head,
      nodes.Wolf3D_Teeth
    ];
    
    let targetFound = false;
    nodesToCheck.forEach(node => {
      if (node?.morphTargetDictionary?.[target] !== undefined) {
        targetFound = true;
        const index = node.morphTargetDictionary[target];
        if (node.morphTargetInfluences && node.morphTargetInfluences[index] !== undefined) {
          node.morphTargetInfluences[index] = THREE.MathUtils.lerp(
            node.morphTargetInfluences[index],
            value,
            speed
          );
        }
      }
    });
    
    // Log ocasional para morphTargets no encontrados cuando el valor es significativo
    if (!targetFound && value > 0.1 && Math.random() < 0.05) {
      console.warn(`[SafeAvatar] MorphTarget '${target}' not found in model. Value: ${value.toFixed(2)}`);
    }
  };

  const [blink, setBlink] = useState(false);
  const [winkLeft, setWinkLeft] = useState(false);
  const [winkRight, setWinkRight] = useState(false);
  const [facialExpression, setFacialExpression] = useState("");
  const [audio, setAudio] = useState();
  
  // 🎯 THROTTLING: Reducir frecuencia de lip-sync de 60fps a ~15fps
  const frameCountRef = useRef(0);

  useFrame(() => {
    // 🎯 THROTTLING: Solo procesar lip-sync cada 4 frames (~15fps)
    frameCountRef.current += 1;
    const shouldUpdateLipSync = frameCountRef.current % 4 === 0;
    
    // ✨ FACIAL EXPRESSIONS - con aislamiento durante habla
    if (nodes.EyeLeft?.morphTargetDictionary) {
      // Durante habla: usar mismo throttling y skip mouth morphTargets
      const shouldUpdateFacial = (isAgentSpeaking || voiceSpectrum > 0.01) ? shouldUpdateLipSync : true;
      const facialLerpSpeed = (isAgentSpeaking || voiceSpectrum > 0.01) ? 0.08 : 0.1;
      
      if (shouldUpdateFacial) {
        Object.keys(nodes.EyeLeft.morphTargetDictionary).forEach((key) => {
          // Skip blinking (handled separately)
          if (key === "eyeBlinkLeft" || key === "eyeBlinkRight") return;
          
          // 🚫 Skip mouth morphTargets during speech to avoid conflicts
          if ((isAgentSpeaking || voiceSpectrum > 0.01) && MOUTH_MORPH_TARGETS.includes(key)) {
            if (Math.random() < 0.01) { // Log ocasional para debugging
              console.log(`[SafeAvatar] Skipping mouth morphTarget '${key}' during speech - reserved for lip-sync`);
            }
            return;
          }
          
          const mapping = facialExpressions[facialExpression];
          if (mapping && mapping[key]) {
            lerpMorphTarget(key, mapping[key], facialLerpSpeed);
          } else {
            lerpMorphTarget(key, 0, facialLerpSpeed);
          }
        });
      }
    }

    // 👀 BLINKING (siempre activo)
    lerpMorphTarget("eyeBlinkLeft", blink || winkLeft ? 1 : 0, 0.5);
    lerpMorphTarget("eyeBlinkRight", blink || winkRight ? 1 : 0, 0.5);

    // 🎵 VOICE SPECTRUM LIPSYNC - Sistema unificado con THROTTLING
    if ((voiceSpectrum > 0.01 || isAgentSpeaking) && shouldUpdateLipSync) {
      // Debug: Log cuando se activa el lip-sync
      if (Math.random() < 0.02) { // 2% de probabilidad para no saturar
        console.log(`[SafeAvatar LIPSYNC] Applying morphs - voiceSpectrum: ${voiceSpectrum.toFixed(3)}, consonant: ${consonantStrength.toFixed(2)}, vowelMid: ${vowelMidStrength.toFixed(2)}, vowelOpen: ${vowelOpenStrength.toFixed(2)}`);
      }
      
      // Sistema de 3 estados basado en intensidad de spectrum
      
      // 🎯 SISTEMA SIMPLIFICADO: Solo 2 estados principales para evitar cambios bruscos
      
      // Estado 1: BOCA CERRADA/SEMI-CERRADA (spectrum < 0.5)
      if (voiceSpectrum < 0.5) {
        lerpMorphTarget("viseme_PP", 0.6, 0.08);  // Más sutil y lerp lento
        lerpMorphTarget("viseme_O", 0.2, 0.08);   // Ligera apertura
        lerpMorphTarget("viseme_aa", 0, 0.08);
        lerpMorphTarget("viseme_I", 0, 0.08);
      }
      // Estado 2: BOCA ABIERTA (spectrum >= 0.5)
      else {
        lerpMorphTarget("viseme_aa", 0.7, 0.08);  // Más sutil que 1.0
        lerpMorphTarget("viseme_O", 0.3, 0.08);   // Blend suave
        lerpMorphTarget("viseme_PP", 0, 0.08);
        lerpMorphTarget("viseme_I", 0.2, 0.08);   // Ligera contribución
      }
      
      // APERTURA DE MANDÍBULA más sutil
      lerpMorphTarget("jawOpen", mouthOpen * 0.25, 0.08);  // Reducido de 0.5 a 0.25
      
    } else {
      // 📝 LIPSYNC TRADICIONAL (solo para chat de texto cuando NO hay voz)
      // FIX: Usar condición más simple para chat tradicional
      if (message && lipsync && audio?.currentTime && !isAgentSpeaking && voiceSpectrum < 0.01) {
        const appliedMorphTargets = [];
        const currentAudioTime = audio.currentTime;
        
        for (let i = 0; i < lipsync.mouthCues.length; i++) {
          const mouthCue = lipsync.mouthCues[i];
          if (currentAudioTime >= mouthCue.start && currentAudioTime <= mouthCue.end) {
            appliedMorphTargets.push(mouthCue.value);
          }
        }

        const TRADITIONAL_MORPH_TARGETS = ["viseme_I", "viseme_A", "viseme_O", "viseme_U"];
        
        TRADITIONAL_MORPH_TARGETS.forEach((morphTarget) => {
          let morphTargetValue = appliedMorphTargets.includes(morphTarget) ? 1 : 0;
          lerpMorphTarget(morphTarget, morphTargetValue, 0.2);
        });
      } else {
        // RESETEAR todos los visemas cuando no hay audio
        const ALL_VISEMES = ["viseme_PP", "viseme_aa", "viseme_O", "viseme_I", "viseme_U", "viseme_FF", "viseme_TH", "viseme_kk"];  // Corregido: aa en minúscula
        ALL_VISEMES.forEach(viseme => {
          lerpMorphTarget(viseme, 0, 0.2);
        });
        lerpMorphTarget("jawOpen", 0, 0.2);
      }
    }
  });

  // Auto blinking
  useEffect(() => {
    let blinkTimeout;
    const nextBlink = () => {
      blinkTimeout = setTimeout(() => {
        setBlink(true);
        setTimeout(() => {
          setBlink(false);
          nextBlink();
        }, 100);
      }, THREE.MathUtils.randInt(1000, 5000));
    };
    nextBlink();
    return () => clearTimeout(blinkTimeout);
  }, []);

  // Render with safe node checking and explicit structure for Ready Player Me model
  return (
    <group {...props} dispose={null} ref={group}>
      {nodes.Hips && <primitive object={nodes.Hips} />}
      
      {/* Body mesh */}
      {nodes.Wolf3D_Body && (
        <skinnedMesh
          name="Wolf3D_Body"
          geometry={nodes.Wolf3D_Body.geometry}
          material={materials.Wolf3D_Body}
          skeleton={nodes.Wolf3D_Body.skeleton}
        />
      )}
      
      {/* Outfit Bottom */}
      {nodes.Wolf3D_Outfit_Bottom && (
        <skinnedMesh
          name="Wolf3D_Outfit_Bottom"
          geometry={nodes.Wolf3D_Outfit_Bottom.geometry}
          material={materials.Wolf3D_Outfit_Bottom}
          skeleton={nodes.Wolf3D_Outfit_Bottom.skeleton}
        />
      )}
      
      {/* Outfit Footwear */}
      {nodes.Wolf3D_Outfit_Footwear && (
        <skinnedMesh
          name="Wolf3D_Outfit_Footwear"
          geometry={nodes.Wolf3D_Outfit_Footwear.geometry}
          material={materials.Wolf3D_Outfit_Footwear}
          skeleton={nodes.Wolf3D_Outfit_Footwear.skeleton}
        />
      )}
      
      {/* Outfit Top */}
      {nodes.Wolf3D_Outfit_Top && (
        <skinnedMesh
          name="Wolf3D_Outfit_Top"
          geometry={nodes.Wolf3D_Outfit_Top.geometry}
          material={materials.Wolf3D_Outfit_Top}
          skeleton={nodes.Wolf3D_Outfit_Top.skeleton}
        />
      )}
      
      {/* Hair */}
      {nodes.Wolf3D_Hair && (
        <skinnedMesh
          name="Wolf3D_Hair"
          geometry={nodes.Wolf3D_Hair.geometry}
          material={materials.Wolf3D_Hair}
          skeleton={nodes.Wolf3D_Hair.skeleton}
        />
      )}
      
      {/* EYES - Critical for Ready Player Me models */}
      {nodes.EyeLeft && (
        <skinnedMesh
          name="EyeLeft"
          geometry={nodes.EyeLeft.geometry}
          material={materials.Wolf3D_Eye}
          skeleton={nodes.EyeLeft.skeleton}
          morphTargetDictionary={nodes.EyeLeft.morphTargetDictionary}
          morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences}
        />
      )}
      
      {nodes.EyeRight && (
        <skinnedMesh
          name="EyeRight"
          geometry={nodes.EyeRight.geometry}
          material={materials.Wolf3D_Eye}
          skeleton={nodes.EyeRight.skeleton}
          morphTargetDictionary={nodes.EyeRight.morphTargetDictionary}
          morphTargetInfluences={nodes.EyeRight.morphTargetInfluences}
        />
      )}
      
      {/* Head with morph targets for expressions */}
      {nodes.Wolf3D_Head && (
        <skinnedMesh
          name="Wolf3D_Head"
          geometry={nodes.Wolf3D_Head.geometry}
          material={materials.Wolf3D_Skin}
          skeleton={nodes.Wolf3D_Head.skeleton}
          morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary}
          morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences}
        />
      )}
      
      {/* Teeth with morph targets */}
      {nodes.Wolf3D_Teeth && (
        <skinnedMesh
          name="Wolf3D_Teeth"
          geometry={nodes.Wolf3D_Teeth.geometry}
          material={materials.Wolf3D_Teeth}
          skeleton={nodes.Wolf3D_Teeth.skeleton}
          morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary}
          morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences}
        />
      )}
      
      {/* Glasses if present */}
      {nodes.Wolf3D_Glasses && (
        <skinnedMesh
          name="Wolf3D_Glasses"
          geometry={nodes.Wolf3D_Glasses.geometry}
          material={materials.Wolf3D_Glasses}
          skeleton={nodes.Wolf3D_Glasses.skeleton}
        />
      )}
    </group>
  );
}

useGLTF.preload("/models/clara.glb");
useGLTF.preload("/models/animations.glb");
