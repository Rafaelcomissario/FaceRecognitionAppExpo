import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';

import { useFaceDetector } from 'react-native-vision-camera-face-detector';

import { useSharedValue } from 'react-native-worklets-core';

import {
  LivenessDetector,
  LIVENESS_STATES,
} from '../utils/livenessDetector';

const DEFAULT_SIZE = 280;

const FACE_DETECTOR_OPTIONS = {
  performanceMode: 'accurate',
  classificationMode: 'all',
  landmarkMode: 'all',
  trackingEnabled: true,
  minFaceSize: 0.2,
};

export default function FaceLivenessCamera({
  onCapture,
  size = DEFAULT_SIZE,
  style,
}) {
  const { hasPermission, requestPermission } = useCameraPermission();

  const device = useCameraDevice('front');

  const camera = useRef(null);

  const detectorRef = useRef(new LivenessDetector());

  const [livenessState, setLivenessState] = useState(
    LIVENESS_STATES.CENTER
  );

  const [instruction, setInstruction] = useState(
    'Inicializando câmera...'
  );

  const [isVerified, setIsVerified] = useState(false);

  const [capturedUri, setCapturedUri] = useState(null);

  const [isCapturing, setIsCapturing] = useState(false);

  const processingRef = useRef(false);

  const facePayload = useSharedValue(null);

  const processingDone = useSharedValue(false);

  useEffect(() => {
    processingRef.current = isVerified || !!capturedUri;
  }, [isVerified, capturedUri]);

  const { detectFaces } = useFaceDetector(
    FACE_DETECTOR_OPTIONS
  );

  /**
   * VALIDAÇÃO DE ILUMINAÇÃO
   */
  const validateLighting = (face) => {
    if (!face) return false;

    return face.faceWidth > 120;
  };

  /**
   * FRAME PROCESSOR
   */
  const frameProcessor = useFrameProcessor(
    (frame) => {
      'worklet';

      if (processingDone.value) return;

      const faces = detectFaces(frame);

      /**
       * APENAS UMA FACE
       */
      if (faces.length === 1) {
        const f = faces[0];

        facePayload.value = {
          faceCount: faces.length,

          boundsX: f.bounds.x,
          boundsY: f.bounds.y,

          leftEye:
            f.leftEyeOpenProbability ?? -1,

          rightEye:
            f.rightEyeOpenProbability ?? -1,

          yawAngle: f.yawAngle ?? 0,

          faceWidth: f.bounds.width,
          faceHeight: f.bounds.height,
        };
      } else {
        facePayload.value = {
          faceCount: faces.length,
        };
      }
    },
    [detectFaces, facePayload, processingDone]
  );

  /**
   * PROCESSAMENTO DE LIVENESS
   */
  useEffect(() => {
    const interval = setInterval(() => {
      if (processingRef.current) return;

      const payload = facePayload.value;

      /**
       * SEM FACE
       */
      if (!payload) {
        const result =
          detectorRef.current.processFace(null);

        if (result.state)
          setLivenessState(result.state);

        if (result.instructions)
          setInstruction(result.instructions);

        return;
      }

      /**
       * VALIDAÇÃO DE LUZ
       */
      if (
        payload.faceCount === 1 &&
        !validateLighting(payload)
      ) {
        setInstruction(
          'Ambiente muito escuro ou rosto distante'
        );

        return;
      }

      /**
       * PROCESSAMENTO
       */
      const result =
        detectorRef.current.processFace(payload);

      if (result.state)
        setLivenessState(result.state);

      if (result.instructions)
        setInstruction(result.instructions);

      /**
       * VERIFICADO
       */
      if (result.verified) {
        setIsVerified(true);

        processingDone.value = true;

        setTimeout(() => {
          takePhoto();
        }, 1000);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [facePayload, processingDone]);

  /**
   * CAPTURA
   */
  const takePhoto = useCallback(async () => {
    if (!camera.current || isCapturing)
      return;

    setIsCapturing(true);

    try {
      const photo =
        await camera.current.takePhoto({
          qualityPrioritization: 'quality',
        });

      const uri = `file://${photo.path}`;

      setCapturedUri(uri);
    } catch (err) {
      console.warn(
        'Falha na captura da foto:',
        err
      );
    } finally {
      setIsCapturing(false);
    }
  }, [isCapturing]);

  /**
   * REINICIAR
   */
  const retake = useCallback(() => {
    setCapturedUri(null);

    processingDone.value = false;

    facePayload.value = null;

    detectorRef.current.reset();

    setIsVerified(false);

    setLivenessState(
      LIVENESS_STATES.CENTER
    );

    setInstruction(
      'Posicione seu rosto no frame'
    );
  }, [facePayload, processingDone]);

  /**
   * SEM PERMISSÃO
   */
  if (!hasPermission) {
    return (
      <View
        style={[
          styles.centerContainer,
          {
            width: size,
            height: size,
          },
          style,
        ]}
      >
        <Text style={styles.text}>
          Camera permission is required
        </Text>

        <TouchableOpacity
          style={styles.permissionButton}
          onPress={requestPermission}
        >
          <Text
            style={
              styles.permissionButtonText
            }
          >
            Grant Permission
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  /**
   * SEM CÂMERA
   */
  if (!device) {
    return (
      <View
        style={[
          styles.centerContainer,
          {
            width: size,
            height: size,
          },
          style,
        ]}
      >
        <Text style={styles.text}>
          Nenhuma câmera frontal disponível
        </Text>
      </View>
    );
  }

  /**
   * PREVIEW DA FOTO
   */
  if (capturedUri) {
    return (
      <View style={[{ width: size }, style]}>
        <View
          style={[
            styles.cameraBox,
            {
              width: size,
              height: size,
            },
          ]}
        >
          <Image
            source={{ uri: capturedUri }}
            style={styles.capturedImage}
          />

          {isCapturing && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator
                size="large"
                color="#fff"
              />
            </View>
          )}
        </View>

        <View style={styles.previewActions}>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={retake}
          >
            <Text
              style={styles.retryButtonText}
            >
              Tentar novamente
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.confirmButton}
            onPress={() =>
              onCapture?.(capturedUri)
            }
          >
            <Text
              style={
                styles.confirmButtonText
              }
            >
              Confirmar
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  /**
   * CÂMERA
   */
  return (
    <View style={[{ width: size }, style]}>
      <View
        style={[
          styles.cameraBox,
          {
            width: size,
            height: size,
          },
        ]}
      >
        <Camera
          ref={camera}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={true}
          frameProcessor={frameProcessor}
          photo={true}
        />

        <View
          style={styles.faceGuide}
          pointerEvents="none"
        />

        <View
          style={styles.statusOverlay}
          pointerEvents="none"
        >
          {isVerified ? (
            <View
              style={styles.verifiedBadge}
            >
              <Text
                style={styles.verifiedText}
              >
                ✓
              </Text>
            </View>
          ) : (
            <View
              style={
                styles.instructionBubble
              }
            >
              <Text
                style={
                  styles.instructionText
                }
              >
                {instruction}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cameraBox: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },

  camera: {
    ...StyleSheet.absoluteFillObject,
  },

  faceGuide: {
    position: 'absolute',
    width: '65%',
    height: '80%',
    borderRadius: 999,
    borderWidth: 2,
    borderColor:
      'rgba(255,255,255,0.3)',
    top: '10%',
    left: '17.5%',
  },

  statusOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 8,
  },

  instructionBubble: {
    backgroundColor:
      'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },

  instructionText: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'center',
  },

  verifiedBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#22c55e',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    top: 8,
    right: 8,
  },

  verifiedText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  capturedImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },

  centerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
  },

  text: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 16,
  },

  permissionButton: {
    marginTop: 12,
    backgroundColor: '#3b82f6',
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
  },

  permissionButtonText: {
    color: '#fff',
    fontWeight: '600',
  },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor:
      'rgba(0,0,0,0.3)',
    borderRadius: 12,
  },

  previewActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 12,
  },

  retryButton: {
    flex: 1,
    backgroundColor: '#6b7280',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },

  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },

  confirmButton: {
    flex: 1,
    backgroundColor: '#22c55e',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },

  confirmButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});