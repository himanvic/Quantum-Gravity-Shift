import * as THREE from "three";
import { ANOMALY, APHASE, BIOMES, H } from "../core/constants.js";

export function createTunnelFx(scene) {
  const tunnelGroup = new THREE.Group();
  scene.add(tunnelGroup);

  // Instant frame-1 flat PBR materials; async OffscreenCanvas worker swaps in 512x512 textures off the boot path
  const floorMats = [
    new THREE.MeshStandardMaterial({ color: BIOMES[0].floor, roughness: 0.24, metalness: 0.72, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: BIOMES[0].floor, roughness: 0.26, metalness: 0.72, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
  ];
  const planeGeo = new THREE.PlaneGeometry(7.8, 128);
  const floorMesh = new THREE.Mesh(planeGeo, floorMats[0]);
  floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(0, 0, -54);
  const ceilMesh = new THREE.Mesh(planeGeo, floorMats[1]);
  ceilMesh.rotation.x = Math.PI / 2; ceilMesh.position.set(0, H, -54);
  tunnelGroup.add(floorMesh, ceilMesh);

  // Sculpted Architectural Arch Pillars (1 Instanced draw call)
  const ARCH_COUNT = 26;
  const archMat = new THREE.MeshStandardMaterial({ color: 0x16102b, metalness: 0.85, roughness: 0.28 });
  const archInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 4.3, 0.42), archMat, ARCH_COUNT * 2);
  archInst.frustumCulled = false;
  const archDummy = new THREE.Object3D();
  for (let i = 0; i < ARCH_COUNT; i++) {
    const z = 4 - i * 4.8;
    archDummy.position.set(-4.05, 2.0, z); archDummy.updateMatrix(); archInst.setMatrixAt(i * 2, archDummy.matrix);
    archDummy.position.set(4.05, 2.0, z); archDummy.updateMatrix(); archInst.setMatrixAt(i * 2 + 1, archDummy.matrix);
  }
  archInst.instanceMatrix.needsUpdate = true;
  tunnelGroup.add(archInst);

  // Distant Cyber-Skyline Towers (1 Instanced draw call)
  const SKY_COUNT = 44;
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x0d0820, emissive: 0x1b0f3b, emissiveIntensity: 0.75, metalness: 0.6, roughness: 0.4 });
  const skylineInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 26, 2.6), skyMat, SKY_COUNT);
  skylineInst.frustumCulled = false;
  for (let i = 0; i < SKY_COUNT; i++) {
    const side = (i % 2 === 0) ? -1 : 1;
    archDummy.position.set(side * (11 + (i % 5) * 4.2), -2 + ((i * 7) % 10), 8 - Math.floor(i / 2) * 5.8);
    archDummy.scale.set(1, 0.7 + ((i * 13) % 10) * 0.12, 1);
    archDummy.updateMatrix(); skylineInst.setMatrixAt(i, archDummy.matrix);
  }
  skylineInst.instanceMatrix.needsUpdate = true;
  tunnelGroup.add(skylineInst);

  // === v6.0 UNIFIED GPU VERTEX-DISPLACED TUNNEL & WORMHOLE UBER-SHADER (1 draw call, zero CPU vertex uploads!) ===
  const RING_COUNT = 32, RING_SEGS = 16;
  const vertCount = RING_COUNT * RING_SEGS * 2;
  const aSquare = new Float32Array(vertCount * 2);
  const aCircle = new Float32Array(vertCount * 2);
  const aBaseZ = new Float32Array(vertCount);
  const dummyPos = new Float32Array(vertCount * 3);

  const sqPts = [], ciPts = [];
  for (let s = 0; s < RING_SEGS; s++) {
    const a = (s / RING_SEGS) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a), cy = Math.sin(a);
    const m = Math.max(Math.abs(cx), Math.abs(cy));
    sqPts.push([(cx / m) * 3.85, (cy / m) * 2.0]);
    ciPts.push([cx * 4.1, cy * 3.15]);
  }
  let vi = 0;
  for (let r = 0; r < RING_COUNT; r++) {
    const bz = 8 - r * 4;
    for (let s = 0; s < RING_SEGS; s++) {
      const n = (s + 1) % RING_SEGS;
      aSquare[vi * 2] = sqPts[s][0]; aSquare[vi * 2 + 1] = sqPts[s][1];
      aCircle[vi * 2] = ciPts[s][0]; aCircle[vi * 2 + 1] = ciPts[s][1];
      aBaseZ[vi] = bz; vi++;
      aSquare[vi * 2] = sqPts[n][0]; aSquare[vi * 2 + 1] = sqPts[n][1];
      aCircle[vi * 2] = ciPts[n][0]; aCircle[vi * 2 + 1] = ciPts[n][1];
      aBaseZ[vi] = bz; vi++;
    }
  }
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute("position", new THREE.BufferAttribute(dummyPos, 3));
  ringGeo.setAttribute("aSquare", new THREE.BufferAttribute(aSquare, 2));
  ringGeo.setAttribute("aCircle", new THREE.BufferAttribute(aCircle, 2));
  ringGeo.setAttribute("aBaseZ", new THREE.BufferAttribute(aBaseZ, 1));

  const tunnelUberMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(BIOMES[0].line) },
      uScroll: { value: 0 },
      uRoundness: { value: 0 },
      uBendX: { value: 0 },
      uBendY: { value: 0 },
      uTwist: { value: 0 },
      uOpacity: { value: 0.72 },
    },
    vertexShader: `
      attribute vec2 aSquare;
      attribute vec2 aCircle;
      attribute float aBaseZ;
      uniform float uScroll;
      uniform float uRoundness;
      uniform float uBendX;
      uniform float uBendY;
      uniform float uTwist;
      varying float vDepth;
      void main() {
        float z = aBaseZ + uScroll;
        float depth = max(0.0, -z) / 96.0;
        vDepth = depth;
        float d2 = depth * depth;
        vec2 p = mix(aSquare, aCircle, uRoundness);
        float rot = uTwist * (0.35 + depth * 1.4) * uRoundness;
        float cr = cos(rot), sr = sin(rot);
        vec2 rp = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr);
        vec3 pos = vec3(rp.x + uBendX * d2 * 18.0, rp.y + 2.0 + uBendY * d2 * 12.0, z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vDepth;
      void main() {
        float fade = smoothstep(1.15, 0.05, vDepth);
        gl_FragColor = vec4(uColor * (1.15 - vDepth * 0.35), uOpacity * fade);
      }`,
  });
  const morphRings = new THREE.LineSegments(ringGeo, tunnelUberMat);
  morphRings.frustumCulled = false;
  scene.add(morphRings);

  // Black Hole Singularity + Volumetric Lensing Shader + Wormhole Portal
  const singularityGroup = new THREE.Group();
  singularityGroup.position.set(0, 2, -76);
  singularityGroup.visible = false;
  scene.add(singularityGroup);
  const bhShaderMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(0xff8a3d) }, uColorB: { value: new THREE.Color(0xf43f5e) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);
        if (r < 0.36) { gl_FragColor = vec4(0.005, 0.002, 0.012, 1.0); return; }
        float photon = exp(-pow((r - 0.40) * 14.0, 2.0)) * 2.2;
        float swirl = sin(a * 6.0 - uTime * 4.5 + r * 14.0) * 0.5 + 0.5;
        float swirl2 = cos(a * 3.0 + uTime * 3.2 - r * 10.0) * 0.5 + 0.5;
        float disk = exp(-pow((r - 0.56) * 4.8, 2.0)) * (0.55 + 0.45 * swirl * swirl2);
        float halo = exp(-pow((r - 0.72) * 3.5, 2.0)) * 0.45;
        vec3 col = mix(uColorB, uColorA, swirl) * (disk * 1.8 + halo) + vec3(1.0, 0.92, 0.8) * photon;
        float alpha = clamp(photon + disk + halo, 0.0, 1.0) * smoothstep(1.0, 0.78, r);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const bhCore = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), bhShaderMat);
  const bhDiskInner = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.28, 12, 48), new THREE.MeshBasicMaterial({ color: 0xffb938, transparent: true, opacity: 0.75 }));
  const bhDiskOuter = new THREE.Mesh(new THREE.TorusGeometry(10.0, 0.18, 10, 48), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.55 }));
  const whPortal = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.45, 12, 48), new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.92 }));
  bhDiskInner.rotation.x = 1.18; bhDiskOuter.rotation.x = 1.24;
  singularityGroup.add(bhCore, bhDiskInner, bhDiskOuter, whPortal);

  // Swirling 3D Warp Portal Gate
  const portalGateGroup = new THREE.Group();
  portalGateGroup.visible = false;
  scene.add(portalGateGroup);
  const portalOuterMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.95 });
  const portalInnerMat = new THREE.MeshBasicMaterial({ color: 0xa98bff, transparent: true, opacity: 0.85, wireframe: true });
  const portalDiscMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
  const portalOuterRing = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.28, 12, 48), portalOuterMat);
  const portalInnerRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.16, 10, 32), portalInnerMat);
  const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(4.1, 32), portalDiscMat);
  portalGateGroup.add(portalOuterRing, portalInnerRing, portalDisc);

  let trackMapTex = null;

  function applyBakedTextures(trackBitmap, roughBitmap) {
    const map = new THREE.Texture(trackBitmap);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 16);
    map.needsUpdate = true;
    const rough = new THREE.Texture(roughBitmap);
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    rough.repeat.set(2, 24);
    rough.needsUpdate = true;
    trackMapTex = map;
    for (const fm of floorMats) {
      fm.map = map;
      fm.roughnessMap = rough;
      fm.needsUpdate = true;
    }
  }

  function updateMorphTunnel(scroll, roundness, bendX, bendY, twist) {
    floorMesh.visible = roundness < 0.85;
    ceilMesh.visible = roundness < 0.85;
    archInst.visible = roundness < 0.65;
    if (trackMapTex) trackMapTex.offset.y = -scroll * 0.25;
    floorMats[0].opacity = 0.34 * (1 - roundness);
    floorMats[1].opacity = 0.34 * (1 - roundness);
    tunnelGroup.position.z = scroll;
    tunnelUberMat.uniforms.uScroll.value = scroll;
    tunnelUberMat.uniforms.uRoundness.value = roundness;
    tunnelUberMat.uniforms.uBendX.value = bendX;
    tunnelUberMat.uniforms.uBendY.value = bendY;
    tunnelUberMat.uniforms.uTwist.value = twist;
  }

  function updateAnomalyVisuals(dt, aType, aPhase, portalZ, portalOpen, bendX, bendY, isBoss) {
    portalGateGroup.visible = portalOpen > 0.01;
    if (portalGateGroup.visible) {
      const isExit = aPhase === APHASE.ACTIVE;
      const isBH = aType === ANOMALY.BLACKHOLE;
      portalOuterMat.color.setHex(isExit ? 0xffffff : (isBoss ? 0xf43f5e : (isBH ? 0xff8a3d : 0x00f5d4)));
      portalInnerMat.color.setHex(isExit ? 0xffb938 : (isBH ? 0xf43f5e : 0xa98bff));
      portalDiscMat.color.setHex(isExit ? 0xffffff : (isBH ? 0xff5500 : 0x00f5d4));
      const depth = Math.max(0, -portalZ) / 96, d2 = depth * depth;
      portalGateGroup.position.set(bendX * d2 * 18.0, 2.0 + bendY * d2 * 12.0, portalZ);
      const s = Math.max(0.05, portalOpen * 1.15);
      portalGateGroup.scale.set(s, s, 1);
      portalOuterRing.rotation.z += dt * 5.2;
      portalInnerRing.rotation.z -= dt * 7.5;
    }

    const showSingularity = aType !== ANOMALY.NONE && (aPhase === APHASE.TELEGRAPH || aPhase === APHASE.ACTIVE);
    singularityGroup.visible = showSingularity;
    if (showSingularity) {
      const isBH = aType === ANOMALY.BLACKHOLE;
      bhCore.visible = isBH; bhDiskInner.visible = isBH; bhDiskOuter.visible = isBH; whPortal.visible = !isBH;
      singularityGroup.position.set(bendX * 16, 2 + bendY * 10, aPhase === APHASE.TELEGRAPH ? -88 : -74);
      bhShaderMat.uniforms.uTime.value += dt * (isBoss ? 1.5 : 1.0);
      bhDiskInner.rotation.z += dt * (isBoss ? 3.8 : 2.6);
      bhDiskOuter.rotation.z -= dt * (isBoss ? 2.6 : 1.8);
      whPortal.rotation.z += dt * 3.4;
      const sc = aPhase === APHASE.TELEGRAPH ? 0.85 : (isBoss ? 1.38 : 1.15);
      singularityGroup.scale.set(sc, sc, sc);
    }
  }

  return {
    floorMats,
    tunnelColor: tunnelUberMat.uniforms.uColor.value,
    applyBakedTextures,
    updateMorphTunnel,
    updateAnomalyVisuals,
  };
}
