# FaceRecognitionAppExpo — AGENTS.md

## Commands

| Action | Command |
|--------|---------|
| Start dev | `npm start` |
| iOS | `npm run ios` |
| Android | `npm run android` |
| Web | `npm run web` |
| EAS build | `eas build --profile production` (also: `development`, `preview`) |

No lint, test, typecheck, or formatter scripts exist.

## Key facts

- **Expo 54** managed workflow, **plain JS** (no TypeScript).
- **Requires a dev build** (not Expo Go) — uses `react-native-vision-camera` with frame processors and `react-native-vision-camera-face-detector` for on-device ML Kit face detection.
- **Babel config** in `babel.config.js` — adds `react-native-worklets-core/plugin` to compile `'worklet'` directives in frame processors.
- Entry: `index.js` → `registerRootComponent(App)`. The only app code is in `App.js`.
- **Face liveness flow**: `components/FaceLivenessCamera.js` — front camera in a square box, real-time face detection via frame processor, liveness checks (anti-spoof motion variance + blink detection), then "Take Photo" button enables. Captured photo shown with "Retake" option. Built for low-end Android devices (`performanceMode: 'fast'`).
- **LivenessDetector state machine** in `utils/livenessDetector.js`: SEARCHING → CHECKING_MOTION → WAITING_BLINK → VERIFIED.
- **`VERIFICATION_API_URL`** in `App.js:5` is hardcoded to a placeholder — must be changed to a real endpoint before use. The API is expected to return a boolean-like response (handles `verified`, `success`, `match`, or bare boolean). Sends a single `face` field as `multipart/form-data`.
- Android package: `com.rcomissario.FaceRecognitionAppExpo`.
- EAS project ID: `1c4f3797-3ec6-4034-9960-b8d395afcbea` (`app.json` → `extra.eas.projectId`).
- No `.env` files or env var loading configured.
- Expo prebuild needed after fresh clone: `npx expo prebuild` (applies the `react-native-vision-camera` config plugin).
