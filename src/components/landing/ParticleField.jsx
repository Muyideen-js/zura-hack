'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Two formations share one point cloud: a room of team tables (in-person, everyone in one place)
// and a globe (online, builders everywhere). `mode` picks which one the points settle into.

function rand(seed) {
  // Small deterministic PRNG so the cloud looks the same on every load.
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function globePoints(count, radius, r) {
  const out = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const jitter = 1 + (r() - 0.5) * 0.04;
    out[i * 3] = Math.cos(theta) * ring * radius * jitter;
    out[i * 3 + 1] = y * radius * jitter;
    out[i * 3 + 2] = Math.sin(theta) * ring * radius * jitter;
  }
  return out;
}

// In-person: clusters of points sitting on a tilted floor, like teams gathered around tables in one room.
function roomPoints(count, r) {
  const tables = [];
  const cols = 5;
  const rows = 3;
  for (let row = 0; row < rows; row++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * 0.78 + (row % 2 ? 0.39 : 0) - 0.2;
      const z = (row - (rows - 1) / 2) * 0.85;
      tables.push([x, z]);
    }
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = tables[Math.floor(r() * tables.length)];
    const roll = r();
    let x;
    let y;
    let z;
    if (roll < 0.1) {
      // ambient dust above the room
      x = (r() - 0.5) * 4.4;
      y = (r() - 0.2) * 2.4;
      z = (r() - 0.5) * 3;
    } else if (roll < 0.55) {
      // the table: a dense disc
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.17;
      x = t[0] + Math.cos(a) * d;
      z = t[1] + Math.sin(a) * d;
      y = (r() - 0.5) * 0.03;
    } else {
      // people around it: small clumps on a ring
      const seat = Math.floor(r() * 6);
      const a = (seat / 6) * Math.PI * 2 + (r() - 0.5) * 0.35;
      const d = 0.27 + (r() - 0.5) * 0.05;
      x = t[0] + Math.cos(a) * d;
      z = t[1] + Math.sin(a) * d;
      y = 0.05 + r() * 0.16;
    }
    // tilt the floor towards the viewer
    out[i * 3] = x;
    out[i * 3 + 1] = y - z * 0.55 - 0.1;
    out[i * 3 + 2] = z * 0.8;
  }
  return out;
}

const vertexShader = /* glsl */ `
  attribute vec3 aZ;
  attribute vec3 aGlobe;
  attribute float aRand;
  uniform float uMix;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vTint;

  void main() {
    vTint = step(0.92, fract(aRand * 97.0));
    float t = clamp((uMix - aRand * 0.35) / 0.65, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(aZ, aGlobe, t);

    // Points scatter outward mid-flight, then settle into the new shape.
    float burst = sin(t * 3.14159);
    p += normalize(p + vec3(0.0001)) * burst * (0.25 + aRand * 0.6);

    p += 0.018 * vec3(
      sin(uTime * 0.9 + aRand * 40.0),
      cos(uTime * 0.7 + aRand * 23.0),
      sin(uTime * 0.6 + aRand * 11.0)
    );

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.55 + aRand * 0.9) / -mv.z;
    vAlpha = (0.35 + 0.65 * aRand) * smoothstep(-9.0, -3.0, mv.z);
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  varying float vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    vec3 c = mix(vec3(0.953, 0.949, 0.929), vec3(0.831, 1.0, 0.239), vTint);
    gl_FragColor = vec4(c, a);
  }
`;

export default function ParticleField({ mode = 'in-person', className = '' }) {
  const hostRef = useRef(null);
  const targetRef = useRef(mode === 'online' ? 1 : 0);
  const renderOnceRef = useRef(null);

  useEffect(() => {
    targetRef.current = mode === 'online' ? 1 : 0;
    if (renderOnceRef.current) renderOnceRef.current();
  }, [mode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      return undefined; // No WebGL: the CSS grid behind the hero is the fallback.
    }

    const small = window.innerWidth < 720;
    const count = small ? 4200 : 9000;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
    camera.position.set(0, 0, 6.2);

    const r = rand(2026);
    const geometry = new THREE.BufferGeometry();
    const z = roomPoints(count, r);
    const globe = globePoints(count, 1.4, r);
    const rnd = new Float32Array(count);
    for (let i = 0; i < count; i++) rnd[i] = r();
    geometry.setAttribute('position', new THREE.BufferAttribute(z, 3));
    geometry.setAttribute('aZ', new THREE.BufferAttribute(z, 3));
    geometry.setAttribute('aGlobe', new THREE.BufferAttribute(globe, 3));
    geometry.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uMix: { value: targetRef.current },
        uTime: { value: 0 },
        uSize: { value: small ? 26 : 30 },
        uPixelRatio: { value: pixelRatio },
      },
    });

    const group = new THREE.Group();
    group.add(new THREE.Points(geometry, material));
    scene.add(group);

    function resize() {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Sit to the right of the headline on wide screens, centred behind it on narrow ones.
      group.position.x = w > 900 ? 1.55 : 0;
      group.scale.setScalar(w > 900 ? 1 : 0.82);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    if (reduce) {
      renderOnceRef.current = () => {
        material.uniforms.uMix.value = targetRef.current;
        renderer.render(scene, camera);
      };
      renderOnceRef.current();
      return () => {
        renderOnceRef.current = null;
        ro.disconnect();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    }

    const pointer = { x: 0, y: 0 };
    function onPointer(e) {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    }
    window.addEventListener('pointermove', onPointer, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(host);

    const clock = new THREE.Clock();
    let raf = 0;
    let spin = 0;
    function tick() {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!visible || document.hidden) return;
      const u = material.uniforms;
      u.uTime.value += dt;
      u.uMix.value += (targetRef.current - u.uMix.value) * Math.min(1, dt * 1.6);
      // The globe turns freely; heading back to the room it unwinds to the nearest full turn so it faces front.
      if (targetRef.current === 1) {
        spin += dt * 0.12;
      } else {
        const home = Math.round(spin / (Math.PI * 2)) * Math.PI * 2;
        spin += (home - spin) * Math.min(1, dt * 1.6);
      }
      const sway = Math.sin(u.uTime.value * 0.3) * 0.22;
      group.rotation.y = spin + sway * (1 - u.uMix.value) + pointer.x * 0.25;
      group.rotation.x += ((pointer.y * 0.18 + u.uMix.value * 0.25) - group.rotation.x) * Math.min(1, dt * 3);
      renderer.render(scene, camera);
    }
    tick();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      io.disconnect();
      ro.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className={className} aria-hidden="true" />;
}
