/**
 * Hand Tracker — wraps MediaPipe Hands and manages webcam input.
 * Falls back gracefully if webcam or MediaPipe is unavailable.
 */

export class HandTracker {
  constructor(videoEl, overlayCanvas) {
    this.video = videoEl;
    this.overlay = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');
    this.landmarks = null;
    this.handedness = null;
    this.ready = false;
    this.failed = false;
    this._onResult = this._onResult.bind(this);
  }

  async init() {
    if (typeof Hands === 'undefined') {
      console.warn('MediaPipe Hands not loaded');
      this.failed = true;
      return false;
    }

    try {
      this.hands = new Hands({
        locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
      });

      this.hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.5,
      });

      this.hands.onResults(this._onResult);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      this.video.srcObject = stream;
      await this.video.play();

      this.overlay.width = this.video.videoWidth || 640;
      this.overlay.height = this.video.videoHeight || 480;

      this.ready = true;
      this._tick();
      return true;
    } catch (err) {
      console.warn('Hand tracking init failed:', err);
      this.failed = true;
      return false;
    }
  }

  async _tick() {
    if (!this.ready) return;
    try {
      await this.hands.send({ image: this.video });
    } catch (_) { /* skip frame */ }
    requestAnimationFrame(() => this._tick());
  }

  _onResult(results) {
    this.ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    this.ctx.save();
    this.ctx.translate(this.overlay.width, 0);
    this.ctx.scale(-1, 1);
    this.ctx.drawImage(results.image, 0, 0, this.overlay.width, this.overlay.height);

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      this.landmarks = results.multiHandLandmarks[0];
      this.handedness = results.multiHandedness?.[0]?.label || 'Right';

      for (const hand of results.multiHandLandmarks) {
        this._drawHand(hand);
      }
    } else {
      this.landmarks = null;
      this.handedness = null;
    }

    this.ctx.restore();
  }

  _drawHand(lm) {
    const w = this.overlay.width, h = this.overlay.height;

    const connections = [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [5,9],[9,10],[10,11],[11,12],
      [9,13],[13,14],[14,15],[15,16],
      [13,17],[17,18],[18,19],[19,20],[0,17],
    ];

    this.ctx.strokeStyle = 'rgba(0,255,200,0.8)';
    this.ctx.lineWidth = 2;
    for (const [a, b] of connections) {
      this.ctx.beginPath();
      this.ctx.moveTo(lm[a].x * w, lm[a].y * h);
      this.ctx.lineTo(lm[b].x * w, lm[b].y * h);
      this.ctx.stroke();
    }

    this.ctx.fillStyle = 'rgba(0,255,200,1)';
    for (const p of lm) {
      this.ctx.beginPath();
      this.ctx.arc(p.x * w, p.y * h, 3, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }
}
