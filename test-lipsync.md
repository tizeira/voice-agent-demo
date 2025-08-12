# Lip-Sync Testing Guide

## Test Checklist

### 1. Open Application
- Navigate to http://localhost:5174
- Check console for any errors

### 2. Start Voice Conversation
- Click the microphone/voice button to start conversation with Clara
- Grant microphone permissions if prompted
- Watch console for these key logs:
  - `[Clara] Starting voice conversation...`
  - `✅ Conectado a Clara - ¡Ya puedes hablar!`
  - `[Lip-sync Debug] Conversation object methods:`

### 3. Test Speaking
- Say something to Clara and wait for her response
- Expected console logs when Clara speaks:
  - `[Clara] Mode changed to: speaking`
  - `[Lip-sync DEBUG] Clara STARTED speaking`
  - `[Lip-sync DEBUG] Starting output analysis for lip-sync`
  - One of these:
    - `[Lip-sync] FFT method found!` (if FFT data is available)
    - `[Lip-sync] FFT data empty, activating intelligent simulation` (if FFT returns zeros)
    - `[Lip-sync] Using volume fallback` (if only volume API available)
    - `[Lip-sync] No audio API available, using intelligent simulation` (if no APIs)

### 4. Verify Avatar Animation
- Clara's mouth should move when she speaks
- Movement patterns should include:
  - Smooth oscillation between open/closed
  - Natural variation in intensity
  - Synchronized with speech timing

### 5. Check Voice Spectrum Values
- Console should show periodic logs like:
  - `[Lip-sync] voiceSpectrum: 0.XXX | method: [method] | isAgentSpeaking: true`
  - `[SafeAvatar] Received - voiceSpectrum: 0.XXX`
  - Values should be between 0.15 and 0.85 during speech

### 6. Stop Speaking Test
- When Clara stops speaking, expect:
  - `[Clara] Mode changed to: listening`
  - `[Lip-sync DEBUG] Clara STOPPED speaking`
  - `[Lip-sync DEBUG] Stopping output analysis`
  - Voice spectrum should gradually decay to 0

## Key Fixes Applied

1. **useRef for isAgentSpeaking**: Fixed closure issue where analyze function captured stale state
2. **Separated debug flags**: Each simulation method has its own debug flag to prevent log suppression
3. **Simplified simulation**: Consistent, predictable pattern generation for better visibility
4. **Enhanced logging**: Added debug logs at critical points to track state changes

## Expected Behavior

- **With FFT data**: Real-time frequency analysis drives lip-sync
- **Without FFT data**: Intelligent simulation creates natural speech patterns
- **Fallback chain**: FFT → Volume → Full Simulation → Decay

## Troubleshooting

If lip-sync still doesn't work:
1. Check if `isAgentSpeakingRef.current` is updating correctly
2. Verify `voiceSpectrum` values are being generated (should be > 0 when speaking)
3. Ensure SafeAvatar is receiving and using the voiceSpectrum values
4. Check browser console for any uncaught errors