import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { button, useControls } from "leva";
import React, { useEffect, useRef, useState } from "react";

import * as THREE from "three";
import { useElevenLabs } from "../hooks/useElevenLabs";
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

  // Sistema híbrido: ElevenLabs + Chat tradicional
  const CLARA_AGENT_ID = import.meta.env.VITE_CLARA_AGENT_ID || 'default-agent-id';
  const { isAgentSpeaking, isConnected } = useElevenLabs(CLARA_AGENT_ID);
  
  // Chat tradicional (fallback)
  const { message, onMessagePlayed } = useChat();
  const [chatAudio, setChatAudio] = useState();
  const [lipsync, setLipsync] = useState();

  // Reaccionar a la conversación de voz (ElevenLabs) 
  useEffect(() => {
    if (isConnected) {
      if (isAgentSpeaking) {
        // Clara está hablando por voz
        const talkingOptions = ["Talking_0", "Talking_1"];
        const randomTalking = talkingOptions[Math.floor(Math.random() * talkingOptions.length)];
        setAnimation(randomTalking);
        setFacialExpression("smile");
      } else {
        // Clara está escuchando
        setAnimation("Idle");
        setFacialExpression("default");
      }
    }
  }, [isAgentSpeaking, isConnected]);

  // Reaccionar al chat tradicional (solo cuando no está en modo voz)
  useEffect(() => {
    if (isConnected) return; // Prioridad a la conversación de voz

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
    if (nodes.EyeLeft?.morphTargetDictionary?.[target] !== undefined) {
      const index = nodes.EyeLeft.morphTargetDictionary[target];
      if (nodes.EyeLeft.morphTargetInfluences) {
        nodes.EyeLeft.morphTargetInfluences[index] = THREE.MathUtils.lerp(
          nodes.EyeLeft.morphTargetInfluences[index],
          value,
          speed
        );
      }
    }

    if (nodes.EyeRight?.morphTargetDictionary?.[target] !== undefined) {
      const index = nodes.EyeRight.morphTargetDictionary[target];
      if (nodes.EyeRight.morphTargetInfluences) {
        nodes.EyeRight.morphTargetInfluences[index] = THREE.MathUtils.lerp(
          nodes.EyeRight.morphTargetInfluences[index],
          value,
          speed
        );
      }
    }

    if (nodes.Wolf3D_Head?.morphTargetDictionary?.[target] !== undefined) {
      const index = nodes.Wolf3D_Head.morphTargetDictionary[target];
      if (nodes.Wolf3D_Head.morphTargetInfluences) {
        nodes.Wolf3D_Head.morphTargetInfluences[index] = THREE.MathUtils.lerp(
          nodes.Wolf3D_Head.morphTargetInfluences[index],
          value,
          speed
        );
      }
    }

    if (nodes.Wolf3D_Teeth?.morphTargetDictionary?.[target] !== undefined) {
      const index = nodes.Wolf3D_Teeth.morphTargetDictionary[target];
      if (nodes.Wolf3D_Teeth.morphTargetInfluences) {
        nodes.Wolf3D_Teeth.morphTargetInfluences[index] = THREE.MathUtils.lerp(
          nodes.Wolf3D_Teeth.morphTargetInfluences[index],
          value,
          speed
        );
      }
    }
  };

  const [blink, setBlink] = useState(false);
  const [winkLeft, setWinkLeft] = useState(false);
  const [winkRight, setWinkRight] = useState(false);
  const [facialExpression, setFacialExpression] = useState("");
  const [audio, setAudio] = useState();

  useFrame(() => {
    // Facial expressions
    if (nodes.EyeLeft?.morphTargetDictionary) {
      Object.keys(nodes.EyeLeft.morphTargetDictionary).forEach((key) => {
        const mapping = facialExpressions[facialExpression];
        if (key === "eyeBlinkLeft" || key === "eyeBlinkRight") {
          return; // eyes wink/blink are handled separately
        }
        if (mapping && mapping[key]) {
          lerpMorphTarget(key, mapping[key], 0.1);
        } else {
          lerpMorphTarget(key, 0, 0.1);
        }
      });
    }

    lerpMorphTarget("eyeBlinkLeft", blink || winkLeft ? 1 : 0, 0.5);
    lerpMorphTarget("eyeBlinkRight", blink || winkRight ? 1 : 0, 0.5);

    // LIPSYNC (solo para chat tradicional)
    if (setupMode || !message || !lipsync || !audio?.currentTime) {
      return;
    }

    const appliedMorphTargets = [];
    const currentAudioTime = audio.currentTime;
    for (let i = 0; i < lipsync.mouthCues.length; i++) {
      const mouthCue = lipsync.mouthCues[i];
      if (
        currentAudioTime >= mouthCue.start &&
        currentAudioTime <= mouthCue.end
      ) {
        appliedMorphTargets.push(mouthCue.value);
      }
    }

    const MORPH_TARGET_INFLUENCES = [
      "viseme_I",
      "viseme_A",
      "viseme_O", 
      "viseme_U",
    ];

    MORPH_TARGET_INFLUENCES.forEach((morphTarget, index) => {
      let morphTargetValue = appliedMorphTargets.includes(morphTarget) ? 1 : 0;
      lerpMorphTarget(morphTarget, morphTargetValue, 0.2);
    });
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