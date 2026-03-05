/**
 * CompanionCharacter — a cute floating spirit companion built from Three.js
 * primitives with procedural animation and facial expressions.
 */
import * as THREE from 'three';

const PALETTE = {
  body:      0x9fb5ef,
  bodyEmit:  0x4a69bd,
  eyeWhite:  0xffffff,
  iris:      0x2c3e6b,
  pupil:     0x111111,
  mouth:     0x3d3d5c,
  blush:     0xff8fa3,
  particle:  0xc4b5fd,
};

const EXPRESSIONS = {
  neutral:   { eyeScaleY: 1.0, pupilOffY: 0,     mouthType: 'neutral', blush: 0 },
  happy:     { eyeScaleY: 0.6, pupilOffY: 0.01,   mouthType: 'smile',   blush: 0.4 },
  shy:       { eyeScaleY: 0.7, pupilOffY: 0.04,   mouthType: 'small',   blush: 0.8 },
  surprised: { eyeScaleY: 1.3, pupilOffY: -0.01,  mouthType: 'open',    blush: 0 },
  angry:     { eyeScaleY: 0.8, pupilOffY: 0,      mouthType: 'frown',   blush: 0 },
  love:      { eyeScaleY: 0.55, pupilOffY: 0.01,  mouthType: 'smile',   blush: 0.9 },
};

const ANIM = {
  idle:      { targetY: 0,    scaleBoost: 0, tiltX: 0,    tiltZ: 0,    spinY: 0,   expr: 'neutral',  emitColor: 0x4a69bd, bodyColor: 0x9fb5ef },
  wave:      { targetY: 0.1,  scaleBoost: 0.05, tiltX: 0, tiltZ: 0.2,  spinY: 0,   expr: 'happy',    emitColor: 0x6a89cd, bodyColor: 0xa5c5ff },
  happy:     { targetY: 0.25, scaleBoost: 0.1,  tiltX: 0, tiltZ: 0,    spinY: 0,   expr: 'happy',    emitColor: 0xf0c040, bodyColor: 0xffd480 },
  shy:       { targetY: -0.1, scaleBoost: -0.08, tiltX: 0.15, tiltZ: 0, spinY: 0.3, expr: 'shy',      emitColor: 0xd06090, bodyColor: 0xeaafc8 },
  reach:     { targetY: 0,    scaleBoost: 0.05, tiltX: -0.2, tiltZ: 0,  spinY: 0,   expr: 'happy',    emitColor: 0x50c8a0, bodyColor: 0x80e8c0 },
  surprised: { targetY: 0.3,  scaleBoost: 0.12, tiltX: 0, tiltZ: 0,    spinY: 0,   expr: 'surprised', emitColor: 0xf0f050, bodyColor: 0xfff8b0 },
  angry:     { targetY: 0,    scaleBoost: 0,    tiltX: 0.05, tiltZ: 0,  spinY: 0,   expr: 'angry',    emitColor: 0xd04040, bodyColor: 0xf08080 },
  love:      { targetY: 0.1,  scaleBoost: 0.06, tiltX: 0, tiltZ: -0.15, spinY: 0,  expr: 'love',     emitColor: 0xff60a0, bodyColor: 0xffa0c0 },
};

export class CompanionCharacter {
  constructor() {
    this.group = new THREE.Group();
    this._time = 0;
    this._gesture = 'idle';
    this._lookTarget = new THREE.Vector3(0, 0, 1);

    this._val = {
      posY: 0, scaleBoost: 0, tiltX: 0, tiltZ: 0, spinY: 0,
      eyeScaleY: 1, pupilOffY: 0, blush: 0,
      bodyR: 0.624, bodyG: 0.710, bodyB: 0.937,
      emitR: 0.290, emitG: 0.412, emitB: 0.741,
    };

    this._buildBody();
    this._buildFace();
    this._buildParticles();
    this._buildGlow();
  }

  _buildBody() {
    const geo = new THREE.IcosahedronGeometry(0.8, 4);
    this._bodyMat = new THREE.MeshStandardMaterial({
      color: PALETTE.body,
      emissive: PALETTE.bodyEmit,
      emissiveIntensity: 0.35,
      metalness: 0.05,
      roughness: 0.55,
      transparent: true,
      opacity: 0.92,
    });
    this._body = new THREE.Mesh(geo, this._bodyMat);
    this.group.add(this._body);

    this._innerLight = new THREE.PointLight(0xffffff, 0.8, 3);
    this._body.add(this._innerLight);
  }

  _buildFace() {
    this._faceGroup = new THREE.Group();
    this._faceGroup.position.z = 0.55;
    this._body.add(this._faceGroup);

    // Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: PALETTE.eyeWhite });
    const irisMat = new THREE.MeshBasicMaterial({ color: PALETTE.iris });
    const pupilMat = new THREE.MeshBasicMaterial({ color: PALETTE.pupil });

    this._eyes = [];
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.22, 0.1, 0);

      const sclera = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), eyeMat);
      eyeGroup.add(sclera);

      const iris = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), irisMat);
      iris.position.z = 0.005;
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), pupilMat);
      pupil.position.z = 0.01;
      eyeGroup.add(pupil);

      const highlight = new THREE.Mesh(
        new THREE.CircleGeometry(0.018, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      highlight.position.set(0.025, 0.025, 0.015);
      eyeGroup.add(highlight);

      this._faceGroup.add(eyeGroup);
      this._eyes.push({ group: eyeGroup, iris, pupil });
    }

    // Mouths (swap visibility)
    const mouthY = -0.12;
    this._mouths = {};

    // Neutral — small line
    const neutralShape = new THREE.Shape();
    neutralShape.moveTo(-0.06, 0);
    neutralShape.lineTo(0.06, 0);
    neutralShape.lineTo(0.06, -0.012);
    neutralShape.lineTo(-0.06, -0.012);
    this._mouths.neutral = this._addMouth(neutralShape, mouthY);

    // Smile
    const smileShape = new THREE.Shape();
    smileShape.moveTo(-0.09, 0.01);
    smileShape.quadraticCurveTo(0, -0.07, 0.09, 0.01);
    smileShape.quadraticCurveTo(0, -0.02, -0.09, 0.01);
    this._mouths.smile = this._addMouth(smileShape, mouthY);

    // Small (shy)
    const smallShape = new THREE.Shape();
    smallShape.moveTo(-0.03, 0);
    smallShape.quadraticCurveTo(0, -0.03, 0.03, 0);
    smallShape.quadraticCurveTo(0, -0.01, -0.03, 0);
    this._mouths.small = this._addMouth(smallShape, mouthY);

    // Open (surprised)
    const openShape = new THREE.Shape();
    openShape.absellipse(0, 0, 0.05, 0.07, 0, Math.PI * 2, false, 0);
    this._mouths.open = this._addMouth(openShape, mouthY - 0.01);

    // Frown
    const frownShape = new THREE.Shape();
    frownShape.moveTo(-0.08, -0.02);
    frownShape.quadraticCurveTo(0, 0.05, 0.08, -0.02);
    frownShape.quadraticCurveTo(0, 0.01, -0.08, -0.02);
    this._mouths.frown = this._addMouth(frownShape, mouthY);

    this._setMouth('neutral');

    // Blush cheeks
    const blushMat = new THREE.MeshBasicMaterial({
      color: PALETTE.blush, transparent: true, opacity: 0,
    });
    this._blushL = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), blushMat.clone());
    this._blushL.position.set(-0.32, -0.02, 0);
    this._blushR = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), blushMat.clone());
    this._blushR.position.set(0.32, -0.02, 0);
    this._faceGroup.add(this._blushL, this._blushR);
  }

  _addMouth(shape, y) {
    const geo = new THREE.ShapeGeometry(shape);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: PALETTE.mouth }));
    mesh.position.set(0, y, 0.005);
    mesh.visible = false;
    this._faceGroup.add(mesh);
    return mesh;
  }

  _setMouth(type) {
    for (const [k, m] of Object.entries(this._mouths)) m.visible = (k === type);
  }

  _buildParticles() {
    const count = 60;
    const positions = new Float32Array(count * 3);
    this._particleAngles = new Float32Array(count);
    this._particleRadius = new Float32Array(count);
    this._particleSpeeds = new Float32Array(count);
    this._particleYOff = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this._particleAngles[i] = Math.random() * Math.PI * 2;
      this._particleRadius[i] = 1.0 + Math.random() * 0.6;
      this._particleSpeeds[i] = 0.3 + Math.random() * 0.5;
      this._particleYOff[i] = (Math.random() - 0.5) * 1.2;
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: PALETTE.particle,
      size: 0.04,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._particles = new THREE.Points(geo, mat);
    this.group.add(this._particles);
  }

  _buildGlow() {
    const glowMat = new THREE.MeshBasicMaterial({
      color: PALETTE.bodyEmit,
      transparent: true,
      opacity: 0.08,
      side: THREE.BackSide,
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 24), glowMat);
    this._glowMesh = glow;
    this.group.add(glow);
  }

  setGesture(name) {
    if (ANIM[name]) this._gesture = name;
  }

  setLookTarget(x, y) {
    this._lookTarget.set(
      THREE.MathUtils.clamp((x - 0.5) * -2, -1, 1),
      THREE.MathUtils.clamp((0.5 - y) * 2, -1, 1),
      1
    );
  }

  update(dt) {
    this._time += dt;
    const t = this._time;
    const anim = ANIM[this._gesture] || ANIM.idle;
    const expr = EXPRESSIONS[anim.expr] || EXPRESSIONS.neutral;
    const lerpF = 1 - Math.pow(0.001, dt);

    // Lerp numeric targets
    this._val.posY      = THREE.MathUtils.lerp(this._val.posY, anim.targetY, lerpF);
    this._val.scaleBoost = THREE.MathUtils.lerp(this._val.scaleBoost, anim.scaleBoost, lerpF);
    this._val.tiltX     = THREE.MathUtils.lerp(this._val.tiltX, anim.tiltX, lerpF);
    this._val.tiltZ     = THREE.MathUtils.lerp(this._val.tiltZ, anim.tiltZ, lerpF);
    this._val.spinY     = THREE.MathUtils.lerp(this._val.spinY, anim.spinY, lerpF);
    this._val.eyeScaleY = THREE.MathUtils.lerp(this._val.eyeScaleY, expr.eyeScaleY, lerpF);
    this._val.pupilOffY = THREE.MathUtils.lerp(this._val.pupilOffY, expr.pupilOffY, lerpF);
    this._val.blush     = THREE.MathUtils.lerp(this._val.blush, expr.blush, lerpF);

    // Lerp colors
    const bc = new THREE.Color(anim.bodyColor);
    const ec = new THREE.Color(anim.emitColor);
    this._val.bodyR = THREE.MathUtils.lerp(this._val.bodyR, bc.r, lerpF);
    this._val.bodyG = THREE.MathUtils.lerp(this._val.bodyG, bc.g, lerpF);
    this._val.bodyB = THREE.MathUtils.lerp(this._val.bodyB, bc.b, lerpF);
    this._val.emitR = THREE.MathUtils.lerp(this._val.emitR, ec.r, lerpF);
    this._val.emitG = THREE.MathUtils.lerp(this._val.emitG, ec.g, lerpF);
    this._val.emitB = THREE.MathUtils.lerp(this._val.emitB, ec.b, lerpF);

    // Apply body transform (idle bob + reaction)
    const bob = Math.sin(t * 1.8) * 0.08;
    const sway = Math.sin(t * 0.7) * 0.03;
    this._body.position.y = this._val.posY + bob;
    this._body.position.x = sway;

    const s = 1 + this._val.scaleBoost + Math.sin(t * 2.2) * 0.015;
    this._body.scale.set(s, s, s);

    this._body.rotation.x = this._val.tiltX + Math.sin(t * 1.1) * 0.02;
    this._body.rotation.z = this._val.tiltZ + Math.sin(t * 0.9) * 0.02;
    this._body.rotation.y = this._val.spinY + Math.sin(t * 0.6) * 0.05;

    // Apply wave tilt oscillation
    if (this._gesture === 'wave') {
      this._body.rotation.z += Math.sin(t * 6) * 0.15;
    }
    // Apply angry shake
    if (this._gesture === 'angry') {
      this._body.position.x += Math.sin(t * 25) * 0.03;
    }

    // Colors
    this._bodyMat.color.setRGB(this._val.bodyR, this._val.bodyG, this._val.bodyB);
    this._bodyMat.emissive.setRGB(this._val.emitR, this._val.emitG, this._val.emitB);
    this._glowMesh.material.color.setRGB(this._val.emitR, this._val.emitG, this._val.emitB);
    this._innerLight.color.setRGB(
      this._val.emitR * 0.5 + 0.5,
      this._val.emitG * 0.5 + 0.5,
      this._val.emitB * 0.5 + 0.5,
    );

    // Eyes — look at target
    const lookX = this._lookTarget.x * 0.03;
    const lookY = this._lookTarget.y * 0.03 + this._val.pupilOffY;
    for (const eye of this._eyes) {
      eye.group.scale.y = this._val.eyeScaleY;
      eye.iris.position.x = lookX;
      eye.iris.position.y = lookY;
      eye.pupil.position.x = lookX;
      eye.pupil.position.y = lookY;
    }

    // Mouth
    this._setMouth(expr.mouthType);

    // Blush
    this._blushL.material.opacity = this._val.blush;
    this._blushR.material.opacity = this._val.blush;

    // Particles
    const pos = this._particles.geometry.attributes.position.array;
    const count = pos.length / 3;
    for (let i = 0; i < count; i++) {
      this._particleAngles[i] += this._particleSpeeds[i] * dt;
      const a = this._particleAngles[i];
      const r = this._particleRadius[i] + Math.sin(t + i) * 0.1;
      pos[i * 3]     = Math.cos(a) * r;
      pos[i * 3 + 1] = this._particleYOff[i] + Math.sin(t * 1.5 + i * 0.5) * 0.15 + this._body.position.y;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    this._particles.geometry.attributes.position.needsUpdate = true;

    // Glow pulse
    this._glowMesh.material.opacity = 0.06 + Math.sin(t * 2) * 0.03;
    this._glowMesh.position.copy(this._body.position);
    this._glowMesh.scale.copy(this._body.scale).multiplyScalar(1.35);
  }
}
