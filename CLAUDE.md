# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
# Install dependencies (using yarn)
yarn

# Run development server
yarn dev

# Build for production
yarn build

# Preview production build
yarn preview
```

## Architecture Overview

This is a React Three Fiber (R3F) application that creates an interactive 3D virtual girlfriend experience with AI chat capabilities.

### Core Technology Stack
- **React Three Fiber** (@react-three/fiber) - React renderer for Three.js
- **Drei** (@react-three/drei) - Helper library for R3F with camera controls, environment, shadows
- **Vite** - Build tool and development server
- **TailwindCSS** - Utility-first CSS framework for UI styling
- **Leva** - GUI for debugging 3D scenes and animations

### Application Structure

#### Main Components
- **App.jsx** - Root component that sets up the Canvas and UI layers
- **Experience.jsx** - Manages the 3D scene, camera controls, environment, and avatar placement
- **Avatar.jsx** - Complex 3D character component with:
  - GLTF model loading from `/models/64f1a714fe61576b46f27ca2.glb`
  - Animation system using separate animations file (`/models/animations.glb`)
  - Facial expression morphing with predefined expressions (smile, sad, angry, surprised, etc.)
  - Lip-sync functionality that maps audio phonemes to visemes
  - Automatic eye blinking behavior
  - Debug controls via Leva for testing animations and expressions
- **UI.jsx** - React overlay interface with:
  - Chat input for sending messages
  - Camera zoom toggle
  - Green screen mode toggle for content creation

#### Key Hooks
- **useChat.jsx** - Custom context provider managing:
  - WebSocket/HTTP communication with backend (defaults to `http://localhost:3000`)
  - Message queue system
  - Audio playback from base64-encoded responses
  - Camera zoom state
  - Loading states

### Backend Integration
The frontend expects a backend API at the URL specified by `VITE_API_URL` environment variable (defaults to `http://localhost:3000`). The backend should handle:
- POST `/chat` endpoint accepting `{ message: string }`
- Response format: `{ messages: Array<{ audio: base64String, animation: string, facialExpression: string, lipsync: Object }> }`

### Animation System
- Animations are loaded from FBX/GLB files in `/public/animations/`
- The Avatar component uses a state machine to transition between animations
- Facial expressions use morph targets with smooth lerping
- Lip-sync uses viseme mapping (A-H, X phonemes to corresponding mouth shapes)

### 3D Scene Setup
- Camera positioned at `[0, 0, 1]` with 30° FOV
- Environment preset: "sunset"
- Contact shadows for grounding
- Camera controls with smooth transitions between zoomed/normal views