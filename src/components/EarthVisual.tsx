/**
 * Realistic interactive Earth (ASTRION 2.0).
 *
 * A genuine Three.js sphere textured with the locally bundled NASA Blue Marble
 * day image and Black Marble Earth at Night image, lit by a directional sun with
 * an atmospheric limb and day/night terminator. Lighting defaults to a fixed
 * studio sun; an optional toggle approximates live day/night from NOAA solar
 * equations (illustrative only). Cursor parallax, drag inertia, buttons/keyboard/
 * pinch zoom, reset and optional single satellite marker (ISS) are supported.
 * Three.js is loaded lazily in the browser; a static CSS Earth is shown while
 * loading and whenever WebGL is unavailable. Markers are projected from real
 * lat/lon coordinates by shared pure math (`earthMath.ts`).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type * as ThreeNS from 'three';
import { RotateCcw, Satellite, SunMoon, ZoomIn, ZoomOut } from 'lucide-react';
import { assetUrl } from '../services/data/assets';
import { usePreferences } from '../app/store';
import { useUi } from '../app/hooks';
import { classNames } from '../utils/format';
import {
  EARTH_CAMERA,
  EARTH_DEFAULT_INITIAL_ROTATION,
  orientationForCity,
  projectEarthMarker,
  subsolarPoint,
  sunDirectionFor,
  type GeoPoint,
} from './earthMath';

export interface EarthMarker {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface EarthSatelliteMarker {
  lat: number;
  lon: number;
  label?: string;
}

export interface EarthVisualProps {
  markers?: readonly EarthMarker[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
  /** Legacy initial rotation in radians. Default −1.36 centres roughly on India (about 78°E). */
  initialRotation?: number;
  /** Pause auto-rotation (for example while an overlay is open). */
  paused?: boolean;
  /** Kept for API compatibility. ASTRION 2.0 uses a physical atmosphere instead of decorative orbit rings. */
  orbitRings?: boolean;
  /** Accessible description of the visual. */
  label?: string;
  /** Optional live position marker (for example the ISS while the user has enabled tracking). Never interpolated. */
  satellite?: EarthSatelliteMarker | null;
}

interface CameraTarget {
  fromSpin: number;
  fromTilt: number;
  toSpin: number;
  toTilt: number;
  startedAt: number;
  duration: number;
}

const BASE_AUTO_SPEED = 0.052;
const MIN_TILT = -0.62;
const MAX_TILT = 0.66;
const EFFECTIVE_TILT_LIMIT = 0.78;
/** Parallax ranges: pointer at the edge of the globe turns it by about ±10° horizontally and ±5° vertically. */
const PARALLAX_SPIN_RANGE = 0.34;
const PARALLAX_TILT_RANGE = 0.18;
const SOLAR_REFRESH_MS = 60_000;
/** Fixed studio sun direction used when the approximate live day/night mode is off. */
const STUDIO_SUN = (() => {
  const length = Math.hypot(-0.58, 0.4, 0.78);
  return { x: -0.58 / length, y: 0.4 / length, z: 0.78 / length };
})();
const TEXTURE_URL = assetUrl('earth/earth-blue-marble.jpg');
const NIGHT_TEXTURE_URL = assetUrl('earth/earth-night-lights.webp');

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

const EARTH_VERTEX = `
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const EARTH_FRAGMENT = `
uniform sampler2D uMap;
uniform sampler2D uNightMap;
uniform float uHasNightMap;
uniform vec3 uSunDirection;
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vec3 base = texture2D(uMap, vUv).rgb;
  vec3 n = normalize(vWorldNormal);
  vec3 sun = normalize(uSunDirection);
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  float ndl = dot(n, sun);

  float luminance = dot(base, vec3(0.299, 0.587, 0.114));
  vec3 albedo = mix(vec3(luminance), base, 1.1);
  albedo = pow(max(albedo, vec3(0.0)), vec3(0.96));

  float day = smoothstep(-0.1, 0.72, ndl);
  vec3 lit = albedo * (0.22 + 0.98 * day);

  // Warm scattering near the day-night terminator.
  float terminator = smoothstep(-0.20, 0.02, ndl) * (1.0 - smoothstep(0.02, 0.34, ndl));
  lit += vec3(0.46, 0.24, 0.11) * terminator * 0.26 * (0.3 + luminance);

  // Soft sun glint on open water.
  float water = smoothstep(0.01, 0.1, base.b - base.r);
  vec3 halfVec = normalize(sun + viewDir);
  float specular = pow(max(dot(n, halfVec), 0.0), 46.0) * water * smoothstep(-0.02, 0.3, ndl);
  lit += vec3(0.56, 0.74, 0.88) * specular * 0.5;

  // Night side: deep ocean, faint land outline and illustrative city-light glints.
  float night = 1.0 - smoothstep(-0.18, 0.1, ndl);
  float land = smoothstep(0.012, 0.085, base.r - base.b) * smoothstep(0.06, 0.24, luminance);
  float glints = smoothstep(0.5, 0.82, luminance) * land;
  vec3 nightColour = vec3(0.012, 0.028, 0.058)
    + vec3(0.09, 0.21, 0.32) * (1.0 - land) * 0.15
    + vec3(0.95, 0.72, 0.38) * glints * 0.25;
  // When the bundled NASA Black Marble night-lights texture is available, blend it
  // over the procedural night side for realistic city-light geography.
  vec3 textureNight = texture2D(uNightMap, vUv).rgb;
  vec3 marbleNight = vec3(0.008, 0.018, 0.038)
    + pow(max(textureNight, vec3(0.0)), vec3(0.92)) * vec3(1.35, 1.16, 0.9);
  nightColour = mix(nightColour, marbleNight, uHasNightMap);
  vec3 colour = mix(lit, nightColour, night * 0.93);

  // Atmospheric fresnel rim.
  float fresnel = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);
  colour += vec3(0.28, 0.55, 0.88) * fresnel * (0.3 + 0.5 * day);

  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const ATMO_VERTEX = `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
void main() {
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const ATMO_FRAGMENT = `
uniform vec3 uGlowColour;
uniform vec3 uSunDirection;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
void main() {
  vec3 n = normalize(vWorldNormal);
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  float rim = pow(clamp(1.0 - abs(dot(n, viewDir)), 0.0, 1.0), 3.4);
  float sunSide = 0.65 + 0.35 * smoothstep(-0.4, 0.6, dot(n, normalize(uSunDirection)));
  gl_FragColor = vec4(uGlowColour, rim * 0.72 * sunSide);
}
`;

export function EarthVisual({
  markers = [],
  selectedId = null,
  onSelect,
  className,
  initialRotation = EARTH_DEFAULT_INITIAL_ROTATION,
  paused = false,
  label,
  satellite = null,
}: EarthVisualProps) {
  const { t } = useUi();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markerRefs = useRef<(HTMLElement | null)[]>([]);
  const satelliteRef = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<'loading' | 'webgl' | 'fallback'>('loading');
  const reducePref = usePreferences((s) => s.motion);
  const [systemReduce, setSystemReduce] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [coarsePointer, setCoarsePointer] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(pointer: coarse)').matches;
  });
  const [dragging, setDragging] = useState(false);
  const [zoomLabel, setZoomLabel] = useState(100);
  /** Approximate time-based day/night lighting (off by default: fixed studio sun). */
  const [solar, setSolar] = useState(false);

  /* Mutable render state shared with the animation loop and event handlers. */
  const spinRef = useRef(0);
  const tiltRef = useRef(0);
  const zoomRef = useRef(1);
  const velocityRef = useRef(0);
  const autoFactorRef = useRef(0);
  const draggingRef = useRef(false);
  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const pausedRef = useRef(paused);
  const reduceRef = useRef(reducePref === 'reduce' || systemReduce);
  const coarseRef = useRef(coarsePointer);
  const targetRef = useRef<CameraTarget | null>(null);
  const resumeAtRef = useRef(0);
  const pointerRef = useRef({ id: -1, lastX: 0, lastY: 0, lastT: 0, moved: false, startX: 0, startY: 0 });
  const parallaxRef = useRef({ spin: 0, tilt: 0 });
  const parallaxTargetRef = useRef({ spin: 0, tilt: 0 });
  const touchPointsRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ startDistance: number; startZoom: number } | null>(null);
  const solarRef = useRef(solar);
  const modeRef = useRef(mode);
  const subsolarRef = useRef<GeoPoint>(subsolarPoint(new Date()));
  const markersRef = useRef(markers);
  const selectedRef = useRef(selectedId);
  const onSelectRef = useRef(onSelect);
  const initialRotationRef = useRef(initialRotation);
  const satelliteDataRef = useRef(satellite);
  const ensureLoopRef = useRef<(() => void) | null>(null);
  const renderNowRef = useRef<(() => void) | null>(null);
  const prevSelectedRef = useRef<string | null>(null);

  markersRef.current = markers;
  selectedRef.current = selectedId;
  onSelectRef.current = onSelect;
  pausedRef.current = paused;
  initialRotationRef.current = initialRotation;
  reduceRef.current = reducePref === 'reduce' || systemReduce;
  coarseRef.current = coarsePointer;
  solarRef.current = solar;
  modeRef.current = mode;
  satelliteDataRef.current = satellite;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerQuery = window.matchMedia('(pointer: coarse)');
    const onMotion = () => setSystemReduce(motionQuery.matches);
    const onPointer = () => setCoarsePointer(pointerQuery.matches);
    motionQuery.addEventListener?.('change', onMotion);
    pointerQuery.addEventListener?.('change', onPointer);
    return () => {
      motionQuery.removeEventListener?.('change', onMotion);
      pointerQuery.removeEventListener?.('change', onPointer);
    };
  }, []);

  /** Position DOM city markers to match the current globe orientation. */
  const positionMarkers = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    const fallbackMode = modeRef.current === 'fallback';
    const thetaSpin = fallbackMode ? 0 : spinRef.current + parallaxRef.current.spin;
    const thetaTilt = fallbackMode
      ? 0
      : clamp(tiltRef.current + parallaxRef.current.tilt, -EFFECTIVE_TILT_LIMIT, EFFECTIVE_TILT_LIMIT);
    const orientation = {
      spin: thetaSpin,
      tilt: thetaTilt,
      zoom: zoomRef.current,
      initialRotation: initialRotationRef.current,
    };
    const list = markersRef.current;
    for (let i = 0; i < list.length; i += 1) {
      const element = markerRefs.current[i];
      if (!element) continue;
      const p = projectEarthMarker(list[i], orientation, { width, height });
      element.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      if (p.visible) {
        element.style.visibility = 'visible';
        element.style.opacity = String(0.5 + 0.5 * Math.min(1, p.facing * 1.6));
        element.style.pointerEvents = onSelectRef.current ? 'auto' : 'none';
        element.dataset.side = p.x > width * 0.68 ? 'left' : 'right';
      } else {
        element.style.visibility = 'hidden';
        element.style.pointerEvents = 'none';
      }
    }
    const satelliteElement = satelliteRef.current;
    const satelliteData = satelliteDataRef.current;
    if (satelliteElement) {
      if (satelliteData) {
        const p = projectEarthMarker(satelliteData, orientation, { width, height });
        satelliteElement.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        if (p.visible) {
          satelliteElement.style.visibility = 'visible';
          satelliteElement.style.opacity = String(0.55 + 0.45 * Math.min(1, p.facing * 1.6));
          satelliteElement.dataset.side = p.x > width * 0.68 ? 'left' : 'right';
        } else {
          satelliteElement.style.visibility = 'hidden';
        }
      } else {
        satelliteElement.style.visibility = 'hidden';
      }
    }
  }, []);

  /* ------------------------------ Three.js ------------------------------- */
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let disposed = false;
    let raf = 0;
    let visible = true;
    let renderer: ThreeNS.WebGLRenderer | null = null;
    let scene: ThreeNS.Scene | null = null;
    let camera: ThreeNS.PerspectiveCamera | null = null;
    let group: ThreeNS.Group | null = null;
    let earthMaterial: ThreeNS.ShaderMaterial | null = null;
    let atmosphereMaterial: ThreeNS.ShaderMaterial | null = null;
    let earthGeometry: ThreeNS.SphereGeometry | null = null;
    let atmosphereGeometry: ThreeNS.SphereGeometry | null = null;
    let earthMesh: ThreeNS.Mesh | null = null;
    let atmosphereMesh: ThreeNS.Mesh | null = null;
    let texture: ThreeNS.Texture | null = null;
    let nightTexture: ThreeNS.Texture | null = null;
    let webglReady = false;
    let lastTs: number | null = null;
    let slowFrames = 0;
    let dprCap = 1.75;
    let removeVisibility: (() => void) | null = null;
    let removeContextLost: (() => void) | null = null;
    let intersection: IntersectionObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const tmpMatrix = { value: null as ThreeNS.Matrix4 | null };
    let rotationYMatrix: ThreeNS.Matrix4 | null = null;

    const positionNow = () => positionMarkers();

    const shouldAutoRotate = () => {
      if (reduceRef.current || pausedRef.current || draggingRef.current || hoverRef.current || focusRef.current) return false;
      return performance.now() > resumeAtRef.current;
    };

    const needsLoop = () => {
      if (disposed || !visible || document.visibilityState === 'hidden') return false;
      if (targetRef.current) return true;
      if (draggingRef.current) return true;
      if (Math.abs(velocityRef.current) > 0.002) return true;
      const parallax = parallaxRef.current;
      const parallaxTarget = parallaxTargetRef.current;
      if (Math.abs(parallaxTarget.spin - parallax.spin) > 0.0006) return true;
      if (Math.abs(parallaxTarget.tilt - parallax.tilt) > 0.0006) return true;
      const autoWanted = shouldAutoRotate() ? 1 : 0;
      if (Math.abs(autoFactorRef.current - autoWanted) > 0.003) return true;
      return autoWanted === 1;
    };

    const effectiveSpin = () => spinRef.current + parallaxRef.current.spin;
    const effectiveTilt = () => clamp(tiltRef.current + parallaxRef.current.tilt, -EFFECTIVE_TILT_LIMIT, EFFECTIVE_TILT_LIMIT);

    const applyGroupQuaternion = () => {
      if (!group || !tmpMatrix.value || !rotationYMatrix) return;
      const theta = -Math.PI / 2 + initialRotationRef.current + effectiveSpin();
      tmpMatrix.value.makeRotationX(effectiveTilt()).multiply(rotationYMatrix.makeRotationY(theta));
      group.quaternion.setFromRotationMatrix(tmpMatrix.value);
    };

    const renderScene = () => {
      if (!renderer || !scene || !camera || disposed) return;
      camera.position.z = EARTH_CAMERA.baseDistance / zoomRef.current;
      camera.updateProjectionMatrix();
      applyGroupQuaternion();
      if (earthMaterial && atmosphereMaterial) {
        const sun = solarRef.current
          ? sunDirectionFor(subsolarRef.current, {
              spin: effectiveSpin(),
              tilt: effectiveTilt(),
              initialRotation: initialRotationRef.current,
            })
          : STUDIO_SUN;
        earthMaterial.uniforms.uSunDirection.value.set(sun.x, sun.y, sun.z);
        atmosphereMaterial.uniforms.uSunDirection.value.set(sun.x, sun.y, sun.z);
      }
      positionNow();
      if (webglReady) renderer.render(scene, camera);
    };

    const step = (now: number) => {
      const dt = lastTs === null ? 0 : Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      const target = targetRef.current;
      if (target) {
        const progress = clamp((now - target.startedAt) / target.duration, 0, 1);
        const eased = easeOutCubic(progress);
        spinRef.current = target.fromSpin + (target.toSpin - target.fromSpin) * eased;
        tiltRef.current = target.fromTilt + (target.toTilt - target.fromTilt) * eased;
        if (progress >= 1) {
          targetRef.current = null;
          resumeAtRef.current = now + 3800;
        }
        velocityRef.current = 0;
        autoFactorRef.current = Math.max(0, autoFactorRef.current - dt * 3);
      } else if (!draggingRef.current) {
        const autoWanted = shouldAutoRotate() ? 1 : 0;
        const diff = autoWanted - autoFactorRef.current;
        autoFactorRef.current += clamp(diff, -dt * 1.5, dt * 1.5);
        // Gentle inertia after a drag, decaying smoothly.
        if (Math.abs(velocityRef.current) > 0.0002) {
          spinRef.current += velocityRef.current * dt;
          velocityRef.current *= Math.exp(-dt * 3.1);
        }
        spinRef.current += autoFactorRef.current * BASE_AUTO_SPEED * dt;
      }
      tiltRef.current = clamp(tiltRef.current, MIN_TILT, MAX_TILT);

      // Cursor-follow parallax eases toward its target and freezes while dragging.
      const parallax = parallaxRef.current;
      const parallaxTarget = parallaxTargetRef.current;
      if (reduceRef.current || draggingRef.current) {
        parallax.spin = 0;
        parallax.tilt = 0;
      } else {
        const ease = 1 - Math.exp(-dt * 6);
        parallax.spin += (parallaxTarget.spin - parallax.spin) * ease;
        parallax.tilt += (parallaxTarget.tilt - parallax.tilt) * ease;
        if (Math.abs(parallaxTarget.spin - parallax.spin) < 0.0004) parallax.spin = parallaxTarget.spin;
        if (Math.abs(parallaxTarget.tilt - parallax.tilt) < 0.0004) parallax.tilt = parallaxTarget.tilt;
      }
    };

    const tick = (now: number) => {
      raf = 0;
      if (disposed) return;
      if (!visible || document.visibilityState === 'hidden') {
        lastTs = null;
        return;
      }
      if (!needsLoop()) {
        lastTs = null;
        return;
      }
      const started = performance.now();
      step(now);
      renderScene();
      if (webglReady && lastTs !== null) {
        // Adaptive quality: if frames are consistently slow, lower the pixel ratio cap once.
        if (dtSlow(now, started)) {
          slowFrames += 1;
          if (slowFrames === 24 && dprCap > 1.25) {
            dprCap = 1.25;
            renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
            resize();
          }
        } else {
          slowFrames = Math.max(0, slowFrames - 1);
        }
      }
      ensureLoop();
    };

    const dtSlow = (_now: number, started: number) => performance.now() - started > 26;

    const ensureLoop = () => {
      if (disposed || raf) return;
      if (!needsLoop()) {
        renderScene();
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };

    ensureLoopRef.current = ensureLoop;
    renderNowRef.current = () => {
      // Immediate redraw after an interaction even if the animation loop is idle.
      renderScene();
      ensureLoop();
    };

    const resize = () => {
      if (!renderer || !camera || disposed) return;
      const width = Math.max(120, Math.round(container.clientWidth));
      const height = Math.max(120, Math.round(container.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderScene();
    };

    const start = async () => {
      let THREE: typeof ThreeNS;
      try {
        THREE = await import('three');
      } catch {
        if (!disposed) setMode('fallback');
        return;
      }
      if (disposed) return;

      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch {
        setMode('fallback');
        return;
      }

      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      tmpMatrix.value = new THREE.Matrix4();
      rotationYMatrix = new THREE.Matrix4();

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(EARTH_CAMERA.fovDeg, 1, 0.1, 60);
      camera.position.set(0, 0, EARTH_CAMERA.baseDistance);
      camera.lookAt(0, 0, 0);

      group = new THREE.Group();
      scene.add(group);

      earthGeometry = new THREE.SphereGeometry(1, 96, 64);
      const sunDirection = new THREE.Vector3(STUDIO_SUN.x, STUDIO_SUN.y, STUDIO_SUN.z);
      earthMaterial = new THREE.ShaderMaterial({
        vertexShader: EARTH_VERTEX,
        fragmentShader: EARTH_FRAGMENT,
        uniforms: {
          uMap: { value: null },
          uNightMap: { value: null },
          uHasNightMap: { value: 0 },
          uSunDirection: { value: sunDirection.clone() },
        },
      });
      earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
      group.add(earthMesh);

      atmosphereGeometry = new THREE.SphereGeometry(1.16, 64, 48);
      atmosphereMaterial = new THREE.ShaderMaterial({
        vertexShader: ATMO_VERTEX,
        fragmentShader: ATMO_FRAGMENT,
        uniforms: {
          uGlowColour: { value: new THREE.Color('#5fa9ec') },
          uSunDirection: { value: sunDirection.clone() },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
      scene.add(atmosphereMesh);

      applyGroupQuaternion();
      resize();

      resizeObserver = new ResizeObserver(() => {
        resize();
        positionNow();
      });
      resizeObserver.observe(container);

      removeVisibility = () => undefined;
      const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
          if (raf) {
            window.cancelAnimationFrame(raf);
            raf = 0;
          }
          lastTs = null;
        } else {
          lastTs = null;
          ensureLoop();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      removeVisibility = () => document.removeEventListener('visibilitychange', onVisibilityChange);

      if (typeof IntersectionObserver !== 'undefined') {
        intersection = new IntersectionObserver(
          (entries) => {
            visible = Boolean(entries[0]?.isIntersecting);
            if (visible) {
              lastTs = null;
              ensureLoop();
            } else if (raf) {
              window.cancelAnimationFrame(raf);
              raf = 0;
            }
          },
          { threshold: 0.04 },
        );
        intersection.observe(container);
      }

      const onContextLost = (event: Event) => {
        event.preventDefault();
        webglReady = false;
        if (raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
        setMode('fallback');
      };
      canvas.addEventListener('webglcontextlost', onContextLost);
      removeContextLost = () => canvas.removeEventListener('webglcontextlost', onContextLost);

      const loader = new THREE.TextureLoader();
      loader.load(
        TEXTURE_URL,
        (loaded) => {
          if (disposed || !earthMaterial || !renderer) {
            loaded.dispose();
            return;
          }
          texture = loaded;
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.generateMipmaps = true;
          earthMaterial.uniforms.uMap.value = texture;
          earthMaterial.needsUpdate = true;
          webglReady = true;
          slowFrames = 0;
          setMode('webgl');
          renderScene();
          ensureLoop();
        },
        undefined,
        () => {
          if (!disposed) setMode('fallback');
        },
      );
      // Optional night-lights texture; if it fails the shader keeps its procedural night side.
      loader.load(
        NIGHT_TEXTURE_URL,
        (loaded) => {
          if (disposed || !earthMaterial || !renderer) {
            loaded.dispose();
            return;
          }
          nightTexture = loaded;
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.wrapS = THREE.RepeatWrapping;
          loaded.wrapT = THREE.ClampToEdgeWrapping;
          loaded.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          loaded.minFilter = THREE.LinearMipmapLinearFilter;
          loaded.magFilter = THREE.LinearFilter;
          loaded.generateMipmaps = true;
          earthMaterial.uniforms.uNightMap.value = loaded;
          earthMaterial.uniforms.uHasNightMap.value = 1;
          earthMaterial.needsUpdate = true;
          renderScene();
        },
        undefined,
        () => {
          /* keep the procedural night side */
        },
      );
    };

    void start();

    return () => {
      disposed = true;
      if (raf) window.cancelAnimationFrame(raf);
      ensureLoopRef.current = null;
      renderNowRef.current = null;
      resizeObserver?.disconnect();
      intersection?.disconnect();
      removeVisibility?.();
      removeContextLost?.();
      earthGeometry?.dispose();
      atmosphereGeometry?.dispose();
      earthMaterial?.dispose();
      atmosphereMaterial?.dispose();
      texture?.dispose();
      nightTexture?.dispose();
      if (renderer) {
        renderer.dispose();
        try {
          renderer.forceContextLoss();
        } catch {
          /* context already lost */
        }
      }
      if (group && earthMesh) group.remove(earthMesh);
      if (scene && atmosphereMesh) scene.remove(atmosphereMesh);
    };
  }, [positionMarkers]);

  /* Recompute marker positions when mode changes (fallback uses a fixed orientation). */
  useEffect(() => {
    positionMarkers();
  }, [mode, positionMarkers]);

  /* Changing the selected city turns the globe smoothly toward it. */
  useEffect(() => {
    if (!selectedId) {
      prevSelectedRef.current = null;
      return;
    }
    if (prevSelectedRef.current === selectedId) return;
    prevSelectedRef.current = selectedId;
    const marker = markers.find((m) => m.id === selectedId);
    if (!marker) return;
    const goal = orientationForCity(marker.lat, marker.lon, initialRotationRef.current);
    targetRef.current = {
      fromSpin: spinRef.current,
      fromTilt: tiltRef.current,
      toSpin: goal.spin,
      toTilt: goal.tilt,
      startedAt: performance.now(),
      duration: 780,
    };
    autoFactorRef.current = 0;
    velocityRef.current = 0;
    ensureLoopRef.current?.();
  }, [selectedId, markers]);

  useEffect(() => {
    ensureLoopRef.current?.();
  }, [paused, reducePref, systemReduce, coarsePointer]);

  useEffect(() => {
    positionMarkers();
  }, [markers, selectedId, positionMarkers]);

  useEffect(() => {
    positionMarkers();
  }, [satellite, positionMarkers]);

  /* Approximate live sun position, refreshed once a minute while enabled and visible. */
  useEffect(() => {
    if (!solar) return;
    const refreshSun = () => {
      if (document.visibilityState === 'hidden') return;
      subsolarRef.current = subsolarPoint(new Date());
      renderNowRef.current?.();
    };
    refreshSun();
    const timer = window.setInterval(refreshSun, SOLAR_REFRESH_MS);
    document.addEventListener('visibilitychange', refreshSun);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshSun);
    };
  }, [solar]);

  useEffect(() => {
    // Toggling lighting modes redraws immediately, even when the idle loop is stopped.
    renderNowRef.current?.();
    ensureLoopRef.current?.();
  }, [solar]);

  /* ----------------------------- Interactions ---------------------------- */

  const setZoom = useCallback((next: number) => {
    const zoom = clamp(next, EARTH_CAMERA.minZoom, EARTH_CAMERA.maxZoom);
    zoomRef.current = zoom;
    setZoomLabel(Math.round(zoom * 100));
    renderNowRef.current?.();
  }, []);

  const resetView = useCallback(() => {
    targetRef.current = {
      fromSpin: spinRef.current,
      fromTilt: tiltRef.current,
      toSpin: 0,
      toTilt: 0,
      startedAt: performance.now(),
      duration: 680,
    };
    zoomRef.current = 1;
    setZoomLabel(100);
    velocityRef.current = 0;
    autoFactorRef.current = 0;
    parallaxTargetRef.current = { spin: 0, tilt: 0 };
    renderNowRef.current?.();
    ensureLoopRef.current?.();
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if ((event.target as HTMLElement).closest('button')) return;
    if (event.pointerType === 'touch') {
      touchPointsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* synthetic pointers may not capture */
      }
      if (touchPointsRef.current.size >= 2) {
        // Two-finger pinch controls zoom; it takes over from rotation.
        const points = [...touchPointsRef.current.values()];
        const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        pinchRef.current = { startDistance: Math.max(1, distance), startZoom: zoomRef.current };
        pointerRef.current.id = -1;
        draggingRef.current = false;
        setDragging(false);
        targetRef.current = null;
        velocityRef.current = 0;
        parallaxTargetRef.current = { spin: 0, tilt: 0 };
        ensureLoopRef.current?.();
        return;
      }
    } else if (event.isPrimary === false) {
      return;
    }
    // Cursor parallax eases back to centre while dragging starts.
    parallaxTargetRef.current = { spin: 0, tilt: 0 };
    pointerRef.current = {
      id: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: performance.now(),
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
    };
    draggingRef.current = true;
    targetRef.current = null;
    velocityRef.current = 0;
    setDragging(true);
    if (event.pointerType !== 'touch') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* synthetic pointers may not capture */
      }
    }
    ensureLoopRef.current?.();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch' && touchPointsRef.current.has(event.pointerId)) {
      touchPointsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    const pinch = pinchRef.current;
    if (pinch && touchPointsRef.current.size >= 2) {
      const points = [...touchPointsRef.current.values()];
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      setZoom(pinch.startZoom * (distance / pinch.startDistance));
      return;
    }
    const pointer = pointerRef.current;
    if (draggingRef.current && pointer.id === event.pointerId) {
      const now = performance.now();
      const dx = event.clientX - pointer.lastX;
      const dy = event.clientY - pointer.lastY;
      const dt = Math.max(0.008, (now - pointer.lastT) / 1000);
      if (Math.abs(event.clientX - pointer.startX) + Math.abs(event.clientY - pointer.startY) > 3) pointer.moved = true;
      spinRef.current += dx * 0.0052;
      tiltRef.current = clamp(tiltRef.current + dy * 0.0038, MIN_TILT, MAX_TILT);
      velocityRef.current = clamp((dx * 0.0052) / dt, -1.4, 1.4);
      pointer.lastX = event.clientX;
      pointer.lastY = event.clientY;
      pointer.lastT = now;
      renderNowRef.current?.();
      return;
    }
    // Pointer parallax for mouse/pen: the globe gently follows the cursor.
    if (event.pointerType === 'touch' || reduceRef.current || draggingRef.current) return;
    if ((event.target as HTMLElement | null)?.closest('button')) {
      // Freeze the current offset over a city marker or control so clicks never chase a moving target.
      parallaxTargetRef.current = { spin: parallaxRef.current.spin, tilt: parallaxRef.current.tilt };
      return;
    }
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = clamp((event.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
    const ny = clamp((event.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
    parallaxTargetRef.current = {
      spin: -nx * PARALLAX_SPIN_RANGE,
      tilt: ny * PARALLAX_TILT_RANGE,
    };
    ensureLoopRef.current?.();
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') {
      touchPointsRef.current.delete(event.pointerId);
      if (pinchRef.current) {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          /* pointer capture already released */
        }
        if (touchPointsRef.current.size < 2) {
          pinchRef.current = null;
          draggingRef.current = false;
          setDragging(false);
          pointerRef.current.id = -1;
          resumeAtRef.current = performance.now() + 1800;
          ensureLoopRef.current?.();
        }
        return;
      }
    }
    const pointer = pointerRef.current;
    if (!draggingRef.current || pointer.id !== event.pointerId) return;
    draggingRef.current = false;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture already released */
    }
    if (pointer.moved) {
      // If the pointer rested before release, drop stale velocity.
      if (performance.now() - pointer.lastT > 90) velocityRef.current = 0;
      resumeAtRef.current = performance.now() + 2200;
    } else {
      velocityRef.current = 0;
    }
    ensureLoopRef.current?.();
  };

  const onPointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    hoverRef.current = true;
    ensureLoopRef.current?.();
  };

  const onPointerLeave = () => {
    hoverRef.current = false;
    parallaxTargetRef.current = { spin: 0, tilt: 0 };
    ensureLoopRef.current?.();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let handled = true;
    switch (event.key) {
      case 'ArrowLeft':
        spinRef.current -= 0.16;
        break;
      case 'ArrowRight':
        spinRef.current += 0.16;
        break;
      case 'ArrowUp':
        tiltRef.current = clamp(tiltRef.current + 0.11, MIN_TILT, MAX_TILT);
        break;
      case 'ArrowDown':
        tiltRef.current = clamp(tiltRef.current - 0.11, MIN_TILT, MAX_TILT);
        break;
      case '+':
      case '=':
        setZoom(zoomRef.current + 0.07);
        break;
      case '-':
      case '_':
        setZoom(zoomRef.current - 0.07);
        break;
      case 'Home':
      case '0':
        resetView();
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    event.preventDefault();
    targetRef.current = null;
    velocityRef.current = 0;
    resumeAtRef.current = performance.now() + 3800;
    renderNowRef.current?.();
    ensureLoopRef.current?.();
  };

  const interactive = Boolean(onSelect);
  const fallbackStyle = {
    backgroundImage: `url(${TEXTURE_URL})`,
    backgroundSize: '200% 100%',
    backgroundPosition: '71.5% 46%',
  };

  return (
    <div
      ref={containerRef}
      className={classNames(
        'earth-visual relative aspect-square w-full touch-none select-none overflow-visible',
        dragging ? 'cursor-grabbing' : interactive ? 'cursor-grab' : 'cursor-default',
        className,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onKeyDown={onKeyDown}
      tabIndex={0}
      onFocusCapture={() => {
        focusRef.current = true;
        ensureLoopRef.current?.();
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          focusRef.current = false;
          ensureLoopRef.current?.();
        }
      }}
      role="group"
      aria-roledescription={t('Interactive globe', 'इंटरैक्टिव ग्लोब')}
      aria-label={
        label ??
        t(
          'Illustrative 3D Earth built from NASA Blue Marble and Earth at Night imagery. Drag, or use the arrow keys, to turn the globe; plus and minus zoom; Home resets. Use the buttons to zoom, reset and switch between fixed lighting and approximate live day/night, and select a city marker to explore it.',
          'NASA Blue Marble और Earth at Night चित्रों से बना उदाहरणात्मक 3D पृथ्वी ग्लोब। घुमाने के लिए खींचें या तीर कुंजियाँ दबाएँ; प्लस और माइनस से ज़ूम करें; Home से रीसेट करें। ज़ूम, रीसेट और निश्चित प्रकाश तथा अनुमानित लाइव दिन/रात के बीच बदलने के लिए बटन उपयोग करें, और किसी शहर को खोलने के लिए उसका चिह्न चुनें।',
        )
      }
      data-earth-mode={mode}
      data-earth-dragging={dragging ? 'true' : 'false'}
      data-earth-lighting={solar ? 'live' : 'studio'}
    >
      {/* Soft atmospheric halo behind the sphere */}
      <div
        className="pointer-events-none absolute inset-[2%] rounded-full opacity-80 blur-2xl"
        style={{ background: 'radial-gradient(circle at 42% 38%, rgba(96,169,236,0.32), rgba(18,60,110,0.12) 58%, transparent 72%)' }}
        aria-hidden="true"
      />

      {/* Realistic static fallback (also visible while the lazy 3D module loads) */}
      <div
        className={classNames(
          'pointer-events-none absolute inset-[5%] rounded-full transition-opacity duration-700',
          mode === 'webgl' ? 'opacity-0' : 'opacity-100',
        )}
        aria-hidden="true"
        data-testid="earth-fallback"
      >
        <div className="absolute inset-0 overflow-hidden rounded-full bg-[#0a1b2e] shadow-[inset_-26px_-20px_48px_rgba(2,7,14,0.85),inset_16px_14px_36px_rgba(130,190,235,0.2),0_26px_60px_rgba(2,8,18,0.55)]">
          <div className="absolute inset-0 rounded-full opacity-95" style={fallbackStyle} />
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_26%,rgba(255,255,255,0.2),transparent_38%,rgba(3,10,22,0.2)_60%,rgba(2,8,18,0.78)_92%)]" />
          <div className="absolute inset-0 rounded-full bg-[linear-gradient(112deg,transparent_42%,rgba(4,10,20,0.45)_64%,rgba(2,7,14,0.86)_100%)]" />
        </div>
        <div className="absolute inset-[-3.2%] rounded-full border border-[#6eb2ee]/25 shadow-[0_0_34px_rgba(96,169,236,0.28)]" />
      </div>

      {/* WebGL canvas */}
      <canvas
        ref={canvasRef}
        className={classNames(
          'absolute inset-0 h-full w-full transition-opacity duration-700',
          mode === 'webgl' ? 'opacity-100' : 'opacity-0',
        )}
        aria-hidden="true"
      />

      {/* Projected city markers (only front-facing markers are visible) */}
      <div className="pointer-events-none absolute inset-0">
        {markers.map((marker, index) => {
          const selected = marker.id === selectedId;
          const commonClass = classNames(
            'earth-marker group absolute left-0 top-0 flex h-[1.15rem] w-[1.15rem] items-center justify-center rounded-full',
            interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none',
            selected && 'z-10',
          );
          const content = (
            <>
              <span
                className={classNames(
                  'relative block rounded-full border transition-[width,height,background-color,box-shadow] duration-150',
                  selected
                    ? 'h-[11px] w-[11px] border-white bg-space-amber shadow-[0_0_0_3px_rgba(237,170,76,0.28),0_2px_8px_rgba(0,0,0,0.45)]'
                    : 'h-[7px] w-[7px] border-white/90 bg-white shadow-[0_0_0_2px_rgba(6,12,20,0.4)] group-hover:h-[11px] group-hover:w-[11px] group-hover:bg-space-amber',
                )}
                aria-hidden="true"
              />
              <span
                className={classNames(
                  'earth-marker-label pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md px-2 py-1 text-[0.66rem] font-semibold leading-none shadow-lg transition-opacity duration-150',
                  selected
                    ? 'bg-white text-[#0c1522] opacity-100'
                    : 'bg-[#08111d]/88 text-white opacity-0 backdrop-blur-sm group-hover:opacity-100 group-focus-visible:opacity-100',
                )}
              >
                {marker.name}
              </span>
            </>
          );
          return interactive ? (
            <button
              key={marker.id}
              ref={(el) => {
                markerRefs.current[index] = el;
              }}
              type="button"
              className={commonClass}
              aria-label={marker.name}
              aria-pressed={selected}
              data-city-marker={marker.id}
              onClick={(event) => {
                event.stopPropagation();
                onSelectRef.current?.(marker.id);
              }}
              style={{ visibility: 'hidden' }}
            >
              {content}
            </button>
          ) : (
            <span
              key={marker.id}
              ref={(el) => {
                markerRefs.current[index] = el;
              }}
              className={commonClass}
              title={marker.name}
              style={{ visibility: 'hidden' }}
            >
              {content}
            </span>
          );
        })}
      </div>

      {/* Optional live satellite marker (for example the ISS while tracking is enabled) */}
      {satellite ? (
        <span
          ref={satelliteRef}
          className="earth-satellite pointer-events-none absolute left-0 top-0 z-10 flex h-[18px] w-[18px] items-center justify-center"
          style={{ visibility: 'hidden' }}
          data-satellite-marker="iss"
          aria-hidden="true"
        >
          <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#edaa4c] bg-[#08111d]/90 text-[#ffd18a] shadow-[0_0_0_3px_rgba(237,170,76,0.2),0_2px_8px_rgba(0,0,0,0.45)]">
            <Satellite size={11} aria-hidden="true" />
          </span>
          <span className="earth-satellite-label absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded bg-[#08111d]/85 px-1.5 py-0.5 text-[0.58rem] font-semibold uppercase tracking-wide text-[#ffd18a] shadow backdrop-blur-sm">
            {satellite.label ?? 'ISS'}
          </span>
        </span>
      ) : null}

      {/* Globe controls */}
      <div className="absolute bottom-1 right-1 z-10 flex items-center gap-1 rounded-xl border border-white/12 bg-[#08111d]/72 p-1 text-white shadow-lg backdrop-blur-md">
        <button
          type="button"
          className={classNames(
            'flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 transition-colors',
            solar ? 'bg-[#86bcf7]/20 text-[#c3dcff]' : 'text-white/80 hover:bg-white/12 hover:text-white',
            mode === 'fallback' && 'opacity-45',
          )}
          onClick={() => setSolar((value) => !value)}
          disabled={mode === 'fallback'}
          aria-pressed={solar}
          aria-label={t('Approximate live day and night using the current time', 'वर्तमान समय के अनुसार अनुमानित दिन और रात')}
          title={t('Approximate live day/night from NOAA solar equations (illustrative)', 'NOAA सौर समीकरणों से अनुमानित लाइव दिन/रात (उदाहरणात्मक)')}
          data-testid="earth-day-night"
        >
          <SunMoon size={15} aria-hidden="true" />
          <span className="hidden text-[0.62rem] font-semibold min-[430px]:inline">{t('Day / night', 'दिन / रात')}</span>
        </button>
        <span className="mx-0.5 h-5 w-px bg-white/12" aria-hidden="true" />
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/12 hover:text-white"
          onClick={() => setZoom(zoomRef.current - 0.07)}
          aria-label={t('Zoom out', 'ज़ूम आउट')}
          title={t('Zoom out', 'ज़ूम आउट')}
          data-testid="earth-zoom-out"
        >
          <ZoomOut size={15} aria-hidden="true" />
        </button>
        <span className="mono w-10 text-center text-[0.62rem] text-white/60" aria-hidden="true">
          {zoomLabel}%
        </span>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/12 hover:text-white"
          onClick={() => setZoom(zoomRef.current + 0.07)}
          aria-label={t('Zoom in', 'ज़ूम इन')}
          title={t('Zoom in', 'ज़ूम इन')}
          data-testid="earth-zoom-in"
        >
          <ZoomIn size={15} aria-hidden="true" />
        </button>
        <span className="mx-0.5 h-5 w-px bg-white/12" aria-hidden="true" />
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/12 hover:text-white"
          onClick={resetView}
          aria-label={t('Reset globe orientation', 'ग्लोब की दिशा रीसेट करें')}
          title={t('Reset view', 'दृश्य रीसेट करें')}
          data-testid="earth-reset"
        >
          <RotateCcw size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
