import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Dimensions,
} from 'react-native';

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';

import { useFaceDetector } from 'react-native-vision-camera-face-detector';

import { useSharedValue } from 'react-native-worklets-core';

import Animated, {
  useSharedValue as useAnimatedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';

import LottieView from 'lottie-react-native';

import {
  LivenessDetector,
  LIVENESS_STATES,
} from '../utils/livenessDetector';

const { width } = Dimensions.get('window');

const DEFAULT_SIZE = width * 0.88;

const FACE_DETECTOR_OPTIONS = {
  performanceMode: 'accurate',
  classificationMode: 'all',
  landmarkMode: 'all',
  trackingEnabled: true,
  minFaceSize: 0.15,
};

export default function FaceLivenessCamera({
  onCapture,
  size = DEFAULT_SIZE,
  style,
}) {
  const { hasPermission, requestPermission } =
    useCameraPermission();

  const device = useCameraDevice('front');

  const camera = useRef(null);

  const detectorRef = useRef(
    new LivenessDetector()
  );

  const [instruction, setInstruction] =
    useState('Posicione seu rosto');

  const [capturedUri, setCapturedUri] =
    useState(null);

  const [isCapturing, setIsCapturing] =
    useState(false);

  const [isVerified, setIsVerified] =
    useState(false);

  const [livenessState, setLivenessState] =
    useState(LIVENESS_STATES.CENTER);

  const processingRef = useRef(false);

  const facePayload = useSharedValue(null);

  const processingDone = useSharedValue(false);

  /**
   * ANIMAÇÕES
   */
  const glow = useAnimatedValue(0);

  const arrowMove = useAnimatedValue(0);

  const blinkAnim = useAnimatedValue(0);

  /**
   * GLOW EFFECT
   */
  useEffect(() => {
    glow.value = withRepeat(
      withSequence(
        withTiming(1, {
          duration: 1200,
        }),
        withTiming(0, {
          duration: 1200,
        })
      ),
      -1,
      true
    );
  }, []);

  /**
   * ARROW MOVEMENT
   */
  useEffect(() => {
    arrowMove.value = withRepeat(
      withSequence(
        withTiming(1, {
          duration: 800,
          easing: Easing.linear,
        }),
        withTiming(0, {
          duration: 800,
          easing: Easing.linear,
        })
      ),
      -1,
      true
    );
  }, []);

  /**
   * BLINK
   */
  useEffect(() => {
    blinkAnim.value = withRepeat(
      withSequence(
        withTiming(1, {
          duration: 250,
        }),
        withTiming(0, {
          duration: 250,
        }),
        withTiming(1, {
          duration: 250,
        }),
        withTiming(0, {
          duration: 1800,
        })
      ),
      -1
    );
  }, []);

  /**
   * ANIMATED STYLES
   */
  const glowStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      glow.value,
      [0, 1],
      [0.4, 1]
    );

    const scale = interpolate(
      glow.value,
      [0, 1],
      [1, 1.08]
    );

    return {
      opacity,
      transform: [{ scale }],
    };
  });

  const leftArrowStyle =
    useAnimatedStyle(() => {
      return {
        transform: [
          {
            translateX: interpolate(
              arrowMove.value,
              [0, 1],
              [0, -20]
            ),
          },
        ],
      };
    });

  const rightArrowStyle =
    useAnimatedStyle(() => {
      return {
        transform: [
          {
            translateX: interpolate(
              arrowMove.value,
              [0, 1],
              [0, 20]
            ),
          },
        ],
      };
    });

  const blinkStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scaleY: interpolate(
            blinkAnim.value,
            [0, 1],
            [1, 0.1]
          ),
        },
      ],
    };
  });

  /**
   * DETECTOR
   */
  const { detectFaces } =
    useFaceDetector(
      FACE_DETECTOR_OPTIONS
    );

  /**
   * FRAME PROCESSOR
   */
  const frameProcessor =
    useFrameProcessor(
      (frame) => {
        'worklet';

        if (processingDone.value)
          return;

        const faces = detectFaces(frame);

        /**
         * MÚLTIPLAS FACES
         */
        if (faces.length > 1) {
          facePayload.value = {
            multipleFaces: true,
          };

          return;
        }

        /**
         * SEM FACE
         */
        if (faces.length === 0) {
          facePayload.value = null;
          return;
        }

        const f = faces[0];

        facePayload.value = {
          multipleFaces: false,

          boundsX: f.bounds.x,
          boundsY: f.bounds.y,

          leftEye:
            f.leftEyeOpenProbability ??
            -1,

          rightEye:
            f.rightEyeOpenProbability ??
            -1,

          yawAngle:
            f.yawAngle ?? 0,

          faceWidth:
            f.bounds.width,
        };
      },
      [
        detectFaces,
        facePayload,
        processingDone,
      ]
    );

  /**
   * PROCESSAMENTO
   */
  useEffect(() => {
    const interval = setInterval(() => {
      if (processingRef.current)
        return;

      const payload =
        facePayload.value;

      /**
       * SEM FACE
       */
      if (!payload) {
        setInstruction(
          'Posicione seu rosto no frame'
        );

        return;
      }

      /**
       * MULTIPLE FACES
       */
      if (payload.multipleFaces) {
        setInstruction(
          'Apenas uma pessoa deve aparecer'
        );

        return;
      }

      /**
       * ILUMINAÇÃO
       */
      if (payload.faceWidth < 120) {
        setInstruction(
          'Ambiente escuro ou rosto distante'
        );

        return;
      }

      /**
       * PROCESSAMENTO
       */
      const result =
        detectorRef.current.processFace(
          payload
        );

      if (result.state)
        setLivenessState(
          result.state
        );

      if (result.instructions)
        setInstruction(
          result.instructions
        );

      /**
       * VERIFIED
       */
      if (result.verified) {
        processingDone.value = true;

        setIsVerified(true);

        setTimeout(() => {
          takePhoto();
        }, 1200);
      }
    }, 100);

    return () =>
      clearInterval(interval);
  }, []);

  /**
   * CAPTURA
   */
  const takePhoto = useCallback(async () => {
    if (
      !camera.current ||
      isCapturing
    )
      return;

    setIsCapturing(true);

    try {
      const photo =
        await camera.current.takePhoto({
          qualityPrioritization:
            'quality',
        });

      const uri = `file://${photo.path}`;

      setCapturedUri(uri);
    } catch (e) {
      console.warn(e);
    } finally {
      setIsCapturing(false);
    }
  }, [isCapturing]);

  /**
   * RETAKE
   */
  const retake = useCallback(() => {
    setCapturedUri(null);

    setIsVerified(false);

    detectorRef.current.reset();

    processingDone.value = false;

    facePayload.value = null;

    setInstruction(
      'Posicione seu rosto'
    );

    setLivenessState(
      LIVENESS_STATES.CENTER
    );
  }, []);

  /**
   * ÍCONES MODERNOS
   */
  const renderAnimation = () => {
    switch (livenessState) {
      case LIVENESS_STATES.TURN_LEFT:
        return (
          <Animated.View
            style={[
              styles.iconContainer,
              leftArrowStyle,
            ]}
          >
            <Text style={styles.bigEmoji}>
              👈
            </Text>
          </Animated.View>
        );

      case LIVENESS_STATES.TURN_RIGHT:
        return (
          <Animated.View
            style={[
              styles.iconContainer,
              rightArrowStyle,
            ]}
          >
            <Text style={styles.bigEmoji}>
              👉
            </Text>
          </Animated.View>
        );

      case LIVENESS_STATES.BLINK:
        return (
          <Animated.View
            style={[
              styles.iconContainer,
              blinkStyle,
            ]}
          >
            <Text style={styles.bigEmoji}>
              👁️
            </Text>
          </Animated.View>
        );

      case LIVENESS_STATES.VERIFIED:
        return (
          <LottieView
            source={require('../assets/success.json')}
            autoPlay
            loop={false}
            style={{
              width: 140,
              height: 140,
            }}
          />
        );

      default:
        return (
          <LottieView
            source={require('../assets/face-scan.json')}
            autoPlay
            loop
            style={{
              width: 150,
              height: 150,
            }}
          />
        );
    }
  };

  /**
   * PERMISSÃO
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
        ]}
      >
        <Text style={styles.text}>
          Permissão da câmera necessária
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
            Conceder Permissão
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  /**
   * SEM CAMERA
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
        ]}
      >
        <Text style={styles.text}>
          Nenhuma câmera disponível
        </Text>
      </View>
    );
  }

  /**
   * PREVIEW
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
            <View
              style={
                styles.loadingOverlay
              }
            >
              <ActivityIndicator
                size="large"
                color="#fff"
              />
            </View>
          )}
        </View>

        <View
          style={styles.previewActions}
        >
          <TouchableOpacity
            style={styles.retryButton}
            onPress={retake}
          >
            <Text
              style={
                styles.retryButtonText
              }
            >
              Tentar novamente
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={
              styles.confirmButton
            }
            onPress={() =>
              onCapture?.(
                capturedUri
              )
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
   * CAMERA
   */
  return (
    <View style={[{ width: size }, style]}>
      <Animated.View
        style={[
          styles.cameraBox,
          glowStyle,
          {
            width: size,
            height: size,
          },
        ]}
      >
        <Camera
          ref={camera}
          style={
            StyleSheet.absoluteFill
          }
          device={device}
          isActive={true}
          frameProcessor={
            frameProcessor
          }
          photo={true}
        />

        <View style={styles.darkOverlay} />

        <View
          style={styles.faceGuide}
          pointerEvents="none"
        />

        <View
          style={styles.centerAnimation}
        >
          {renderAnimation()}
        </View>

        <View
          style={styles.statusOverlay}
        >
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
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cameraBox: {
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor:
      'rgba(59,130,246,0.5)',
  },

  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor:
      'rgba(0,0,0,0.18)',
  },

  faceGuide: {
    position: 'absolute',
    width: '68%',
    height: '82%',
    borderRadius: 999,
    borderWidth: 3,
    borderColor:
      'rgba(255,255,255,0.5)',
    top: '9%',
    left: '16%',
  },

  centerAnimation: {
    position: 'absolute',
    top: '34%',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  bigEmoji: {
    fontSize: 70,
  },

  statusOverlay: {
    position: 'absolute',
    bottom: 25,
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  instructionBubble: {
    backgroundColor:
      'rgba(0,0,0,0.75)',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    maxWidth: '86%',
  },

  instructionText: {
    color: '#fff',
    fontSize: 15,
    textAlign: 'center',
    fontWeight: '700',
  },

  capturedImage: {
    width: '100%',
    height: '100%',
  },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor:
      'rgba(0,0,0,0.4)',
  },

  previewActions: {
    flexDirection: 'row',
    marginTop: 18,
    gap: 12,
  },

  retryButton: {
    flex: 1,
    backgroundColor: '#6b7280',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
  },

  retryButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },

  confirmButton: {
    flex: 1,
    backgroundColor: '#22c55e',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
  },

  confirmButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },

  centerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderRadius: 20,
  },

  text: {
    color: '#fff',
    fontSize: 14,
  },

  permissionButton: {
    marginTop: 16,
    backgroundColor: '#2563eb',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },

  permissionButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
});