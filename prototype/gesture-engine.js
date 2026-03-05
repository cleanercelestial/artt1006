/**
 * Gesture Engine — classifies hand landmarks into named gestures.
 * Works with MediaPipe Hands landmark format (21 points, normalised 0-1).
 */

const FINGER_TIPS = [4, 8, 12, 16, 20];
const FINGER_PIPS = [3, 6, 10, 14, 18];

function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function palmCenter(lm) {
  const ids = [0, 5, 9, 13, 17];
  let x = 0, y = 0, z = 0;
  for (const i of ids) { x += lm[i].x; y += lm[i].y; z += lm[i].z || 0; }
  return { x: x / 5, y: y / 5, z: z / 5 };
}

function fingerExtended(lm, idx) {
  const tip = lm[FINGER_TIPS[idx]];
  const pip = lm[FINGER_PIPS[idx]];
  const wrist = lm[0];
  return dist(tip, wrist) > dist(pip, wrist);
}

function extendedCount(lm) {
  let n = 0;
  for (let i = 0; i < 5; i++) if (fingerExtended(lm, i)) n++;
  return n;
}

function grabStrength(lm) {
  return 1 - extendedCount(lm) / 5;
}

function pinchStrength(lm) {
  const d = dist(lm[4], lm[8]);
  return Math.max(0, 1 - d / 0.12);
}

export class GestureEngine {
  constructor() {
    this._prev = null;
    this._velocity = { x: 0, y: 0, z: 0 };
    this._current = 'none';
    this._holdFrames = 0;
    this._cooldown = 0;
    this._confirmed = 'none';
    this._confidence = 0;

    this.HOLD_REQUIRED = 5;
    this.COOLDOWN = 12;
  }

  update(landmarks) {
    if (!landmarks || landmarks.length < 21) {
      this._prev = null;
      this._confirmed = 'none';
      this._confidence = 0;
      return { gesture: 'none', confidence: 0, palm: null, velocity: null };
    }

    const palm = palmCenter(landmarks);

    if (this._prev) {
      this._velocity = {
        x: (palm.x - this._prev.x) * 60,
        y: (palm.y - this._prev.y) * 60,
        z: (palm.z - this._prev.z) * 60,
      };
    }
    this._prev = { ...palm };

    const raw = this._classify(landmarks, palm);

    if (this._cooldown > 0) {
      this._cooldown--;
    } else if (raw.gesture === this._current) {
      this._holdFrames++;
    } else {
      this._current = raw.gesture;
      this._holdFrames = 1;
    }

    if (this._holdFrames >= this.HOLD_REQUIRED && this._current !== this._confirmed) {
      this._confirmed = this._current;
      this._confidence = raw.confidence;
      this._cooldown = this.COOLDOWN;
    }

    return {
      gesture: this._confirmed,
      confidence: this._confidence,
      palm,
      velocity: this._velocity,
    };
  }

  _classify(lm, palm) {
    const grab = grabStrength(lm);
    const pinch = pinchStrength(lm);
    const ext = extendedCount(lm);
    const speed = Math.sqrt(
      this._velocity.x ** 2 + this._velocity.y ** 2 + this._velocity.z ** 2
    );

    // Wave: all fingers extended + fast lateral movement
    if (ext >= 4 && Math.abs(this._velocity.x) > 8 && speed > 10) {
      return { gesture: 'wave', confidence: Math.min(speed / 20, 1) };
    }

    // Fist → angry
    if (grab > 0.75) {
      return { gesture: 'angry', confidence: grab };
    }

    // Pinch → love / blow kiss
    if (pinch > 0.8 && ext <= 2) {
      return { gesture: 'love', confidence: pinch };
    }

    // Push forward (z velocity, negative = toward camera in MediaPipe)
    if (ext >= 4 && this._velocity.z < -4) {
      return { gesture: 'reach', confidence: Math.min(Math.abs(this._velocity.z) / 10, 1) };
    }

    // Fast upward movement → surprised
    if (ext >= 4 && this._velocity.y < -12) {
      return { gesture: 'surprised', confidence: Math.min(Math.abs(this._velocity.y) / 20, 1) };
    }

    // Peace sign (index + middle extended, rest curled)
    if (fingerExtended(lm, 1) && fingerExtended(lm, 2) &&
        !fingerExtended(lm, 3) && !fingerExtended(lm, 4)) {
      return { gesture: 'happy', confidence: 0.85 };
    }

    // Open hand, still → happy
    if (ext >= 4 && speed < 3) {
      return { gesture: 'happy', confidence: 0.7 };
    }

    // Partially curled, slow
    if (ext <= 2 && grab < 0.7 && speed < 3) {
      return { gesture: 'shy', confidence: 0.6 };
    }

    return { gesture: 'idle', confidence: 0.5 };
  }
}
