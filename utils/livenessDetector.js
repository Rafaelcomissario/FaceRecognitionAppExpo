export const LIVENESS_STATES = {
  CENTER: 'center',
  TURN_LEFT: 'turn_left',
  TURN_RIGHT: 'turn_right',
  RETURN_CENTER: 'return_center',
  BLINK: 'blink',
  VERIFIED: 'verified',
};

export class LivenessDetector {
  constructor(options = {}) {
    this.options = {
      blinkThreshold: 0.3,
      requiredBlinks: 1,
      minFaceWidth: 120,
      minFaceHeight: 120,
      ...options,
    };

    this.reset();
  }

  reset() {
    this.state = LIVENESS_STATES.CENTER;

    this.blinks = 0;
    this.eyesWereClosed = false;
  }

  processFace(face) {
    /**
     * SEM FACE
     */
    if (!face || face.faceCount === 0) {
      return {
        state: this.state,
        instructions: 'Posicione seu rosto no frame',
      };
    }

    /**
     * MÚLTIPLAS FACES
     */
    if (face.faceCount > 1) {
      return {
        state: this.state,
        instructions: 'Apenas uma pessoa deve aparecer',
      };
    }

    /**
     * VALIDAÇÃO DE DISTÂNCIA / SPOOF
     */
    if (
      face.faceWidth < this.options.minFaceWidth ||
      face.faceHeight < this.options.minFaceHeight
    ) {
      return {
        state: this.state,
        instructions: 'Aproxime mais o rosto',
      };
    }

    const yaw = face.yawAngle || 0;

    const leftEye = face.leftEye ?? 1;
    const rightEye = face.rightEye ?? 1;

    const eyesClosed =
      leftEye < this.options.blinkThreshold &&
      rightEye < this.options.blinkThreshold;

    switch (this.state) {
      case LIVENESS_STATES.CENTER:
        if (Math.abs(yaw) < 10) {
          this.state = LIVENESS_STATES.TURN_LEFT;

          return {
            state: this.state,
            instructions: 'Vire lentamente para esquerda',
          };
        }

        return {
          state: this.state,
          instructions: 'Olhe para frente',
        };

      case LIVENESS_STATES.TURN_LEFT:
        if (yaw > 18) {
          this.state = LIVENESS_STATES.TURN_RIGHT;

          return {
            state: this.state,
            instructions: 'Agora vire lentamente para direita',
          };
        }

        return {
          state: this.state,
          instructions: 'Vire lentamente para esquerda',
        };

      case LIVENESS_STATES.TURN_RIGHT:
        if (yaw < -18) {
          this.state = LIVENESS_STATES.RETURN_CENTER;

          return {
            state: this.state,
            instructions: 'Volte ao centro',
          };
        }

        return {
          state: this.state,
          instructions: 'Vire lentamente para direita',
        };

      case LIVENESS_STATES.RETURN_CENTER:
        if (Math.abs(yaw) < 10) {
          this.state = LIVENESS_STATES.BLINK;

          return {
            state: this.state,
            instructions: 'Piscar os olhos',
          };
        }

        return {
          state: this.state,
          instructions: 'Volte ao centro',
        };

      case LIVENESS_STATES.BLINK:
        if (eyesClosed) {
          this.eyesWereClosed = true;
        }

        if (this.eyesWereClosed && !eyesClosed) {
          this.blinks++;

          this.eyesWereClosed = false;

          if (this.blinks >= this.options.requiredBlinks) {
            this.state = LIVENESS_STATES.VERIFIED;

            return {
              state: this.state,
              instructions: 'Capturando foto...',
              verified: true,
            };
          }
        }

        return {
          state: this.state,
          instructions: 'Pisque os olhos',
        };

      case LIVENESS_STATES.VERIFIED:
        return {
          state: this.state,
          verified: true,
        };
    }

    return {
      state: this.state,
    };
  }
}