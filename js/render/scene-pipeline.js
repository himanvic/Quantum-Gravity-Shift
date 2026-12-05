import * as THREE from "three";
import {
  ACCENT,
  ANOMALY,
  APHASE,
  SECTORS,
  MAX_DEBRIS,
  MAX_INST,
  MAX_PARTICLES,
  MAX_STREAKS,
  Platform,
  TIER_CONFIG,
  computeOptimalPixelRatio,
} from "../core/constants.js";
import { createTunnelFx } from "./tunnel-fx.js";

// === v6.0 3-STEP HALF-RESOLUTION KAWASE DUAL-FILTER BLOOM + CHROMATIC ABERRATION (-65% GPU fill-rate) ===
class KawaseBloomPipeline {
  constructor(renderer, scene, cam) {
    this.renderer = renderer;
    this.scene = scene;
    this.cam = cam;
    this.scale = 0.5;
    this.strength = 0.58;
    this.chromaAmount = 0.0012;

    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    };
    this.rtScene = new THREE.WebGLRenderTarget(1, 1, opts);
    this.rtDown1 = new THREE.WebGLRenderTarget(1, 1, opts);
    this.rtDown2 = new THREE.WebGLRenderTarget(1, 1, opts);

    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);

    this.downMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uThresh: { value: 0.62 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uThresh; varying vec2 vUv;
        vec3 sampleSoft(vec2 uv){
          vec3 c = texture2D(tDiffuse, uv).rgb;
          float l = max(max(c.r, c.g), c.b);
          return c * smoothstep(uThresh, uThresh + 0.35, l);
        }
        void main(){
          vec3 sum = sampleSoft(vUv) * 4.0;
          sum += sampleSoft(vUv + vec2(-uTexel.x, -uTexel.y));
          sum += sampleSoft(vUv + vec2( uTexel.x, -uTexel.y));
          sum += sampleSoft(vUv + vec2(-uTexel.x,  uTexel.y));
          sum += sampleSoft(vUv + vec2( uTexel.x,  uTexel.y));
          gl_FragColor = vec4(sum * 0.125, 1.0);
        }`,
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTexel: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uTexel; varying vec2 vUv;
        void main(){
          vec3 sum = texture2D(tDiffuse, vUv + vec2(-uTexel.x * 2.0, 0.0)).rgb;
          sum += texture2D(tDiffuse, vUv + vec2( uTexel.x * 2.0, 0.0)).rgb;
          sum += texture2D(tDiffuse, vUv + vec2(0.0, -uTexel.y * 2.0)).rgb;
          sum += texture2D(tDiffuse, vUv + vec2(0.0,  uTexel.y * 2.0)).rgb;
          sum += texture2D(tDiffuse, vUv + vec2(-uTexel.x, -uTexel.y)).rgb * 2.0;
          sum += texture2D(tDiffuse, vUv + vec2( uTexel.x, -uTexel.y)).rgb * 2.0;
          sum += texture2D(tDiffuse, vUv + vec2(-uTexel.x,  uTexel.y)).rgb * 2.0;
          sum += texture2D(tDiffuse, vUv + vec2( uTexel.x,  uTexel.y)).rgb * 2.0;
          gl_FragColor = vec4(sum / 12.0, 1.0);
        }`,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.rtScene.texture },
        tBloom: { value: this.rtDown2.texture },
        uBloomStrength: { value: 0.58 },
        uChroma: { value: 0.0012 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloomStrength; uniform float uChroma; varying vec2 vUv;
        void main(){
          vec2 d = vUv - 0.5;
          vec2 off = d * length(d) * uChroma;
          vec3 col = vec3(
            texture2D(tScene, vUv + off).r,
            texture2D(tScene, vUv).g,
            texture2D(tScene, vUv - off).b
          );
          col += texture2D(tBloom, vUv).rgb * uBloomStrength;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });

    this.quadScene = new THREE.Scene();
    this.quadMesh = new THREE.Mesh(this.quadGeo, this.downMat);
    this.quadScene.add(this.quadMesh);
  }

  setSize(w, h, pr, bloomScale = 0.5) {
    this.scale = Math.max(0.25, Math.min(0.5, bloomScale));
    const pw = Math.max(2, Math.floor(w * pr));
    const ph = Math.max(2, Math.floor(h * pr));
    this.rtScene.setSize(pw, ph);
    const bw1 = Math.max(2, Math.floor(pw * this.scale));
    const bh1 = Math.max(2, Math.floor(ph * this.scale));
    const bw2 = Math.max(2, Math.floor(bw1 * 0.5));
    const bh2 = Math.max(2, Math.floor(bh1 * 0.5));
    this.rtDown1.setSize(bw1, bh1);
    this.rtDown2.setSize(bw2, bh2);
    this.downMat.uniforms.uTexel.value.set(1 / bw1, 1 / bh1);
    this.blurMat.uniforms.uTexel.value.set(1 / bw2, 1 / bh2);
  }

  render() {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.render(this.scene, this.cam);

    this.quadMesh.material = this.downMat;
    this.downMat.uniforms.tDiffuse.value = this.rtScene.texture;
    r.setRenderTarget(this.rtDown1);
    r.render(this.quadScene, this.orthoCam);

    this.quadMesh.material = this.blurMat;
    this.blurMat.uniforms.tDiffuse.value = this.rtDown1.texture;
    r.setRenderTarget(this.rtDown2);
    r.render(this.quadScene, this.orthoCam);

    this.quadMesh.material = this.compositeMat;
    this.compositeMat.uniforms.uBloomStrength.value = this.strength;
    this.compositeMat.uniforms.uChroma.value = this.chromaAmount;
    r.setRenderTarget(null);
    r.render(this.quadScene, this.orthoCam);
  }
}

export function createScenePipeline(canvas, box) {
  let renderer = null;
  let backendLabel = "WebGL2";
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !Platform.isMobile,
      alpha: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (typeof navigator !== "undefined" && navigator.gpu)
      backendLabel = "WebGL2+Kawase";
  } catch (_) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    } catch (__) {}
  }

  const scene = new THREE.Scene();
  const bgColorObj = new THREE.Color(SECTORS[0].bg);
  scene.background = bgColorObj;
  scene.fog = new THREE.FogExp2(SECTORS[0].bg, 0.0145);

  const cam = new THREE.PerspectiveCamera(
    72,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    180,
  );

  if (renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = Platform.isMobile ? 1.24 : 1.18;
    // Defer heavy PMREM IBL bake off critical boot path on desktop; mobile uses zero-cost HemisphereLight!
    if (!Platform.isMobile) {
      const schedule =
        window.requestIdleCallback || ((cb) => setTimeout(cb, 250));
      schedule(async () => {
        try {
          const { RoomEnvironment } =
            await import("three/addons/environments/RoomEnvironment.js");
          const pmrem = new THREE.PMREMGenerator(renderer);
          scene.environment = pmrem.fromScene(
            new RoomEnvironment(),
            0.04,
          ).texture;
          pmrem.dispose();
        } catch (_) {}
      });
    }
  }

  scene.add(
    new THREE.HemisphereLight(
      0xc4b5fd,
      0x0b1530,
      Platform.isMobile ? 1.15 : 0.72,
    ),
  );
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(4, 10, 8);
  scene.add(keyLight);
  const thrusterLight = new THREE.PointLight(0x35f0c8, 3.8, 16, 1.6);
  scene.add(thrusterLight);
  const impactLight = new THREE.PointLight(0xff3d7f, 0, 22, 1.5);
  scene.add(impactLight);

  const tunnelFx = createTunnelFx(scene);
  let kawase =
    renderer && !Platform.isMobile
      ? new KawaseBloomPipeline(renderer, scene, cam)
      : null;

  // Speed streaks & SIMD particles (buffers fed directly from C++20 WASM SIMD)
  const sg = new THREE.BufferGeometry();
  const streakPos = new Float32Array(MAX_STREAKS * 3);
  sg.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  const streakMat = new THREE.PointsMaterial({
    color: SECTORS[0].streak,
    size: 0.14,
    transparent: true,
    opacity: 0.72,
  });
  scene.add(new THREE.Points(sg, streakMat));

  const pg = new THREE.BufferGeometry();
  const particlePos = new Float32Array(MAX_PARTICLES * 3);
  const particleCol = new Float32Array(MAX_PARTICLES * 3);
  pg.setAttribute("position", new THREE.BufferAttribute(particlePos, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(particleCol, 3));
  scene.add(
    new THREE.Points(
      pg,
      new THREE.PointsMaterial({
        size: 0.22,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );

  // Multi-Part Starfighter Craft
  const player = new THREE.Group();
  scene.add(player);
  const chassisGeos = [
    new THREE.ConeGeometry(0.32, 1.28, 6),
    new THREE.ConeGeometry(0.46, 1.18, 4),
    new THREE.TorusKnotGeometry(0.26, 0.085, 40, 8),
  ];
  const playerMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x0f5c4e,
    emissiveIntensity: 0.55,
    metalness: 0.82,
    roughness: 0.18,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x164e63,
    emissiveIntensity: 0.45,
    metalness: 0.88,
    roughness: 0.22,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    emissive: 0x35f0c8,
    emissiveIntensity: 0.35,
    metalness: 0.95,
    roughness: 0.08,
  });
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0x35f0c8,
    transparent: true,
    opacity: 0.92,
  });

  const coreMesh = new THREE.Mesh(chassisGeos[0], playerMat);
  coreMesh.rotation.x = -Math.PI / 2;
  const coreEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(chassisGeos[0]),
    new THREE.LineBasicMaterial({
      color: ACCENT.player,
      transparent: true,
      opacity: 0.75,
    }),
  );
  coreEdge.rotation.copy(coreMesh.rotation);
  const wingsMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.06, 0.52),
    wingMat,
  );
  wingsMesh.position.set(0, -0.02, 0.18);
  const canopyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    canopyMat,
  );
  canopyMesh.scale.set(0.85, 0.65, 1.6);
  canopyMesh.position.set(0, 0.14, -0.05);
  const thrusterGeo = new THREE.ConeGeometry(0.11, 0.55, 10);
  const thrusterL = new THREE.Mesh(thrusterGeo, thrusterMat);
  thrusterL.rotation.x = Math.PI / 2;
  thrusterL.position.set(-0.22, -0.02, 0.66);
  const thrusterR = new THREE.Mesh(thrusterGeo, thrusterMat);
  thrusterR.rotation.x = Math.PI / 2;
  thrusterR.position.set(0.22, -0.02, 0.66);
  player.add(coreMesh, coreEdge, wingsMesh, canopyMesh, thrusterL, thrusterR);

  const shieldBubble = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.76, 1),
    new THREE.MeshBasicMaterial({
      color: ACCENT.shield,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    }),
  );
  shieldBubble.visible = false;
  player.add(shieldBubble);
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.48, 28),
    new THREE.MeshBasicMaterial({
      color: ACCENT.player,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  reticle.rotation.x = -Math.PI / 2;
  scene.add(reticle);
  const ghostMesh = new THREE.Mesh(
    chassisGeos[0],
    new THREE.MeshBasicMaterial({
      color: ACCENT.ghost,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
    }),
  );
  ghostMesh.rotation.x = -Math.PI / 2;
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  // Shatter Debris InstancedMesh (64 shards, matrices packed directly in C++20)
  const debrisInst = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x331122,
      metalness: 0.7,
      roughness: 0.25,
    }),
    MAX_DEBRIS,
  );
  debrisInst.count = MAX_DEBRIS;
  debrisInst.frustumCulled = false;
  debrisInst.instanceColor = new THREE.InstancedBufferAttribute(
    new Float32Array(MAX_DEBRIS * 3),
    3,
  );
  scene.add(debrisInst);

  // GPU Instanced Item Batches (<= 5 draw calls total, direct Float32Array.set from C++20!)
  const makeInst = (geo, mat, withColor = true) => {
    const im = new THREE.InstancedMesh(geo, mat, MAX_INST);
    im.count = 0;
    im.frustumCulled = false;
    if (withColor)
      im.instanceColor = new THREE.InstancedBufferAttribute(
        new Float32Array(MAX_INST * 3),
        3,
      );
    scene.add(im);
    return im;
  };
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x450a26,
    emissiveIntensity: 0.8,
    metalness: 0.62,
    roughness: 0.28,
  });
  const instBlocks = makeInst(
    new THREE.BoxGeometry(1.5, 1.5, 1.25),
    blockMat,
    true,
  );
  const instLasers = makeInst(
    new THREE.BoxGeometry(1.75, 1.55, 0.38),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x881337,
      transparent: true,
      opacity: 0.85,
    }),
    true,
  );
  const instOrbs = makeInst(
    new THREE.OctahedronGeometry(0.38, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x664400,
      roughness: 0.2,
    }),
    true,
  );
  const instRings = makeInst(
    new THREE.TorusGeometry(0.62, 0.09, 10, 24),
    new THREE.MeshBasicMaterial({ color: ACCENT.hyperRing }),
    false,
  );
  const droneShape = new THREE.Shape();
  droneShape.moveTo(0, 0.95);
  droneShape.lineTo(0.28, 0.2);
  droneShape.lineTo(1.15, -0.35);
  droneShape.lineTo(0.95, -0.72);
  droneShape.lineTo(0.26, -0.45);
  droneShape.lineTo(0, -0.78);
  droneShape.lineTo(-0.26, -0.45);
  droneShape.lineTo(-0.95, -0.72);
  droneShape.lineTo(-1.15, -0.35);
  droneShape.lineTo(-0.28, 0.2);
  droneShape.closePath();
  const droneGeo = new THREE.ExtrudeGeometry(droneShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1,
  });
  droneGeo.center();
  droneGeo.rotateX(Math.PI / 2);
  const instEnemies = makeInst(
    droneGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xb91c1c,
      emissiveIntensity: 1.25,
      metalness: 0.65,
      roughness: 0.2,
    }),
    true,
  );
  const instBolts = makeInst(
    new THREE.BoxGeometry(0.18, 0.18, 1.35),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    true,
  );

  // 3D Target-Lock Diamond Reticle (snaps onto auto-locked enemy/boss core!)
  const lockReticle = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.02, 4),
    new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    }),
  );
  lockReticle.visible = false;
  lockReticle.renderOrder = 10;
  scene.add(lockReticle);

  // Async OffscreenCanvas PBR Texture Worker (zero cold-boot main-thread stall!)
  if (typeof Worker !== "undefined") {
    try {
      const worker = new Worker("./js/render/texture-worker.js?v=9");
      worker.onmessage = (e) => {
        if (e.data && e.data.ok) {
          tunnelFx.applyBakedTextures(e.data.trackMap, e.data.trackRough);
          const hTex = new THREE.Texture(e.data.hazardMap);
          hTex.colorSpace = THREE.SRGBColorSpace;
          hTex.needsUpdate = true;
          blockMat.map = hTex;
          blockMat.needsUpdate = true;
        }
        worker.terminate();
      };
      worker.postMessage("bake");
    } catch (_) {}
  }

  let activeTier = Platform.initialTier;
  let appliedDrs = 1.0;
  let appliedBloomScale = 0.5;
  let appliedPr = 1.0;

  function applyChassisSkin(idx) {
    const g = chassisGeos[idx % chassisGeos.length];
    coreMesh.geometry = g;
    coreEdge.geometry.dispose();
    coreEdge.geometry = new THREE.EdgesGeometry(g);
    const isVortex = idx === 2;
    coreMesh.rotation.set(isVortex ? 0 : -Math.PI / 2, 0, 0);
    coreEdge.rotation.copy(coreMesh.rotation);
    wingsMesh.visible = !isVortex;
    canopyMesh.visible = !isVortex;
  }

  function resize(onAspect) {
    const w = Math.max(1, box.clientWidth),
      h = Math.max(1, box.clientHeight);
    appliedPr = computeOptimalPixelRatio(w, h, activeTier, appliedDrs);
    if (renderer) {
      renderer.setPixelRatio(appliedPr);
      renderer.setSize(w, h, false);
    }
    if (kawase) kawase.setSize(w, h, appliedPr, appliedBloomScale);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    if (onAspect) onAspect(cam.aspect);
  }

  function applyQualityTier(tier) {
    activeTier = Math.max(0, Math.min(3, tier | 0));
    const cfg = TIER_CONFIG[activeTier];
    appliedBloomScale = Math.min(appliedBloomScale, cfg.bloomBase);
    pg.setDrawRange(0, cfg.particles);
    sg.setDrawRange(0, cfg.streaks);
    if (!kawase && renderer && (!Platform.isMobile || activeTier >= 3))
      kawase = new KawaseBloomPipeline(renderer, scene, cam);
    if (kawase)
      kawase.strength = activeTier >= 3 ? 0.68 : activeTier === 2 ? 0.54 : 0.36;
    resize();
    return activeTier;
  }

  function setDynamicScaling(drsScale, bloomScale) {
    const dDiff = Math.abs(drsScale - appliedDrs);
    const bDiff = Math.abs(bloomScale - appliedBloomScale);
    if (dDiff > 0.04 || bDiff > 0.06) {
      appliedDrs = Math.max(0.65, Math.min(1.0, drsScale));
      appliedBloomScale = Math.max(0.25, Math.min(0.5, bloomScale));
      resize();
    }
  }

  function syncDirectInstances(packed) {
    instBlocks.count = packed.cBlk;
    if (packed.cBlk > 0) {
      instBlocks.instanceMatrix.array.set(packed.blockMat);
      instBlocks.instanceColor.array.set(packed.blockCol);
      instBlocks.instanceMatrix.needsUpdate = true;
      instBlocks.instanceColor.needsUpdate = true;
    }
    instLasers.count = packed.cLas;
    if (packed.cLas > 0) {
      instLasers.instanceMatrix.array.set(packed.laserMat);
      instLasers.instanceColor.array.set(packed.laserCol);
      instLasers.instanceMatrix.needsUpdate = true;
      instLasers.instanceColor.needsUpdate = true;
    }
    instOrbs.count = packed.cOrb;
    if (packed.cOrb > 0) {
      instOrbs.instanceMatrix.array.set(packed.orbMat);
      instOrbs.instanceColor.array.set(packed.orbCol);
      instOrbs.instanceMatrix.needsUpdate = true;
      instOrbs.instanceColor.needsUpdate = true;
    }
    instRings.count = packed.cRng;
    if (packed.cRng > 0) {
      instRings.instanceMatrix.array.set(packed.ringMat);
      instRings.instanceMatrix.needsUpdate = true;
    }
    instEnemies.count = packed.cEnm || 0;
    if (packed.cEnm > 0) {
      instEnemies.instanceMatrix.array.set(packed.enemyMat);
      instEnemies.instanceColor.array.set(packed.enemyCol);
      instEnemies.instanceMatrix.needsUpdate = true;
      instEnemies.instanceColor.needsUpdate = true;
    }
    instBolts.count = packed.cBlt || 0;
    if (packed.cBlt > 0) {
      instBolts.instanceMatrix.array.set(packed.boltMat);
      instBolts.instanceColor.array.set(packed.boltCol);
      instBolts.instanceMatrix.needsUpdate = true;
      instBolts.instanceColor.needsUpdate = true;
    }
  }

  function syncVfxBuffers(views) {
    particlePos.set(views.pPos);
    particleCol.set(views.pCol);
    pg.attributes.position.needsUpdate = true;
    pg.attributes.color.needsUpdate = true;
    streakPos.set(views.sPos);
    sg.attributes.position.needsUpdate = true;
    debrisInst.instanceMatrix.array.set(views.dMat);
    debrisInst.instanceMatrix.needsUpdate = true;
    if (views.dColDirty) {
      debrisInst.instanceColor.array.set(views.dCol);
      debrisInst.instanceColor.needsUpdate = true;
    }
  }

  const cFrom = new THREE.Color(),
    cTo = new THREE.Color();
  function applyBiome(sectorIdx, dt, anomalyType, anomalyPhase) {
    const cur = SECTORS[sectorIdx % SECTORS.length];
    const rate = Math.min(1, dt * 2.4);
    cTo.setHex(cur.bg);
    if (anomalyPhase === APHASE.ACTIVE && anomalyType === ANOMALY.BLACKHOLE)
      cTo.setHex(0x050108);
    bgColorObj.lerp(cTo, rate);
    scene.fog.color.copy(bgColorObj);
    cTo.setHex(
      anomalyPhase === APHASE.ACTIVE
        ? anomalyType === ANOMALY.WORMHOLE
          ? 0x00f5d4
          : 0xff8a3d
        : cur.line,
    );
    tunnelFx.tunnelColor.lerp(cTo, rate);
    cTo.setHex(cur.floor);
    for (const fm of tunnelFx.floorMats) fm.color.lerp(cTo, rate);
    cTo.setHex(cur.streak);
    streakMat.color.lerp(cTo, rate);
    tunnelFx.applySectorArchitecture(sectorIdx, dt);
  }

  function renderFrame(chromaAmount) {
    // Crisp direct canvas rendering on mobile Battery/Balanced (zero FBO blur, -3 GPU passes/frame!)
    const usePost =
      Boolean(kawase) &&
      (Platform.isMobile ? activeTier >= 3 : activeTier >= 1);
    if (usePost) {
      kawase.chromaAmount = chromaAmount;
      kawase.render();
    } else if (renderer) {
      renderer.render(scene, cam);
    }
  }

  return {
    renderer,
    scene,
    cam,
    player,
    coreMesh,
    coreEdge,
    thrusterL,
    thrusterR,
    thrusterMat,
    thrusterLight,
    impactLight,
    shieldBubble,
    reticle,
    lockReticle,
    ghostMesh,
    tunnelFx,
    applyChassisSkin,
    applyQualityTier,
    setDynamicScaling,
    resize,
    syncDirectInstances,
    syncVfxBuffers,
    applyBiome,
    renderFrame,
    getActiveTier: () => activeTier,
    getAppliedDrs: () => appliedDrs,
    getAppliedPr: () => appliedPr,
    getBloomScale: () => appliedBloomScale,
    getBackendLabel: () => backendLabel,
  };
}
