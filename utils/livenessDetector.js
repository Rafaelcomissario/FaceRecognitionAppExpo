export const LIVENESS_STATES = {
  INIT: 'init',
  SEARCHING: 'searching',
  CHECKING_MOTION: 'checking_motion',
  WAITING_BLINK: 'waiting_blink',
  VERIFIED: 'verified',
};

export class LivenessDetector {
  constructor(options = {}) {
    this.options = {
      stabilityFrames: 15,
      motionSamples: 15,
      motionVarianceThreshold: 0.3,
      blinkEyeThreshold: 0.3,
      requiredBlinks: 1,
      ...options,
    };
    this.reset();
  }

  reset() {
    this.state = LIVENESS_STATES.INIT;
    this.stableFrameCount = 0;
    this.motionDeltas = [];
    this.prevBounds = null;
    this.eyesWereClosed = false;
    this.blinkCount = 0;
    this.missingFrameCount = 0;
  }

  processFace(face) {
    if (!face) {
      this.missingFrameCount++;
      if (this.missingFrameCount > 30) {
        this.state = LIVENESS_STATES.SEARCHING;
        this.stableFrameCount = 0;
        this.motionDeltas = [];
        this.prevBounds = null;
        this.eyesWereClosed = false;
        this.blinkCount = 0;
        return { state: LIVENESS_STATES.SEARCHING, instructions: 'Position your face in the frame' };
      }
      return { state: this.state };
    }
    this.missingFrameCount = 0;

    switch (this.state) {
      case LIVENESS_STATES.INIT:
      case LIVENESS_STATES.SEARCHING: {
        this.stableFrameCount++;
        this.prevBounds = { x: face.boundsX, y: face.boundsY };
        if (this.stableFrameCount >= this.options.stabilityFrames) {
          this.state = LIVENESS_STATES.CHECKING_MOTION;
          return {
            state: this.state,
            instructions: 'Hold still... checking.',
          };
        }
        return {
          state: this.state,
          instructions: 'Hold your face steady...',
        };
      }

      case LIVENESS_STATES.CHECKING_MOTION: {
        if (!face) break;
        if (this.prevBounds) {
          const dx = Math.abs(face.boundsX - this.prevBounds.x);
          const dy = Math.abs(face.boundsY - this.prevBounds.y);
          this.motionDeltas.push(dx + dy);
        }
        this.prevBounds = { x: face.boundsX, y: face.boundsY };

        if (this.motionDeltas.length >= this.options.motionSamples) {
          const variance = this._variance(this.motionDeltas);
          if (variance > this.options.motionVarianceThreshold) {
            this.state = LIVENESS_STATES.WAITING_BLINK;
            return {
              state: this.state,
              instructions: 'Blink your eyes now',
            };
          }
          this.motionDeltas = [];
          return {
            state: this.state,
            instructions: 'Please move your head slightly',
          };
        }
        return {
          state: this.state,
          instructions: 'Hold still...',
        };
      }

      case LIVENESS_STATES.WAITING_BLINK: {
        if (!face) break;
        const leftOpen = face.leftEye >= 0 ? face.leftEye : 1;
        const rightOpen = face.rightEye >= 0 ? face.rightEye : 1;
        const eyesClosed = leftOpen < this.options.blinkEyeThreshold
          && rightOpen < this.options.blinkEyeThreshold;

        if (eyesClosed) {
          this.eyesWereClosed = true;
        }

        if (this.eyesWereClosed && !eyesClosed) {
          this.blinkCount++;
          this.eyesWereClosed = false;
          if (this.blinkCount >= this.options.requiredBlinks) {
            this.state = LIVENESS_STATES.VERIFIED;
            return { state: this.state, instructions: 'Verified!', verified: true };
          }
        }
        return { state: this.state, instructions: 'Blink your eyes...' };
      }

      case LIVENESS_STATES.VERIFIED:
        return { state: this.state, verified: true };
    }

    return { state: this.state };
  }

  _variance(values) {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const sqDiffs = values.map(v => (v - mean) ** 2);
    return sqDiffs.reduce((a, b) => a + b, 0) / values.length;
  }
}
