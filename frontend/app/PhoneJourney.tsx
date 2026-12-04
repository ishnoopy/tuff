"use client";

import { useEffect, useState } from "react";

/**
 * Screens the phone can show. The hero shows the dashboard; each Session flow step
 * (`data-phone-step` in the page) names the screen it shows.
 */
type ScreenId = "dashboard" | "plans" | "log" | "stats";

/** WebGL has no OKLCH, so these are the sRGB values of DESIGN.md's espresso ink and chalk cream. */
const ESPRESSO = 0x1b170f;
const CREAM = 0xf7efe0;

/** Phone poses in radians: angled like the old mockup in the hero, nearly square-on beside the steps. */
const HERO_POSE = { x: 0.2, y: -0.5, z: 0.16 };
const SESSION_POSE = { x: 0.06, y: -0.22, z: 0.03 };

const PHONE_HEIGHT = 1.74;
/** Share of an anchor's height the phone fills. */
const FILL = 0.92;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/**
 * One 3D phone that travels with the scroll: it sits in the hero's slot, glides into
 * the Session flow slot, then stays pinned there while its screen follows the step in view.
 *
 * It runs only on wide screens with motion allowed and WebGL available. Otherwise the
 * page's static fallbacks (the mockup image and the recording) stay, because they are
 * hidden only once `data-phone3d="on"` is set on <html>.
 */
export function PhoneJourney() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setEnabled(wide.matches && !reduced.matches);
    sync();
    wide.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    return () => {
      wide.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const heroAnchor = document.querySelector<HTMLElement>(
      '[data-phone-anchor="hero"]',
    );
    const sessionAnchor = document.querySelector<HTMLElement>(
      '[data-phone-anchor="session"]',
    );
    const steps = [
      ...document.querySelectorAll<HTMLElement>("[data-phone-step]"),
    ];
    if (!heroAnchor || !sessionAnchor) return;

    let disposed = false;
    let cleanup = () => {};

    const setup = async () => {
      const THREE = await import("three");
      const { RoundedBoxGeometry } =
        await import("three/addons/geometries/RoundedBoxGeometry.js");
      if (disposed) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch (error) {
        // No WebGL (old GPU, blocked context): the static fallbacks stay.
        if (error instanceof Error) {
          console.warn("PhoneJourney: WebGL unavailable", error.message);
        }
        return;
      }

      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      canvas.className =
        "pointer-events-none fixed inset-0 z-40 h-full w-full drop-shadow-[0_36px_40px_rgb(29_26_20/0.3)]";
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      // Mount inside <main>: the root layout wraps pages in a z-10 stacking context, so a canvas on
      // <body> would paint over the sticky header instead of sliding under it.
      (heroAnchor.closest("main") ?? document.body).appendChild(canvas);

      const scene = new THREE.Scene();
      // A narrow field of view from far away keeps the phone from skewing near the screen edge.
      const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
      camera.position.set(0, 0, 9);
      const visibleHeight =
        2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(10));

      scene.add(new THREE.HemisphereLight(CREAM, ESPRESSO, 1.6));
      const key = new THREE.DirectionalLight(0xffffff, 2.4);
      key.position.set(2.5, 3, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xffd27a, 1.2);
      rim.position.set(-3, 1, -2);
      scene.add(rim);

      const phone = new THREE.Group();
      scene.add(phone);

      const bodyGeometry = new RoundedBoxGeometry(
        0.84,
        PHONE_HEIGHT,
        0.1,
        6,
        0.13,
      );
      const bodyMaterial = new THREE.MeshStandardMaterial({
        color: ESPRESSO,
        metalness: 0.4,
        roughness: 0.42,
      });
      phone.add(new THREE.Mesh(bodyGeometry, bodyMaterial));

      const buttonGeometry = new THREE.BoxGeometry(0.02, 0.22, 0.04);
      const sideButton = new THREE.Mesh(buttonGeometry, bodyMaterial);
      sideButton.position.set(0.43, 0.32, 0);
      phone.add(sideButton);

      // Screen: a rounded rectangle whose UVs span 0..1 so a full screenshot maps onto it.
      const screenW = 0.77;
      const screenH = screenW * (1298 / 600);
      const r = 0.1;
      const shape = new THREE.Shape();
      shape.moveTo(-screenW / 2 + r, -screenH / 2);
      shape.lineTo(screenW / 2 - r, -screenH / 2);
      shape.quadraticCurveTo(
        screenW / 2,
        -screenH / 2,
        screenW / 2,
        -screenH / 2 + r,
      );
      shape.lineTo(screenW / 2, screenH / 2 - r);
      shape.quadraticCurveTo(
        screenW / 2,
        screenH / 2,
        screenW / 2 - r,
        screenH / 2,
      );
      shape.lineTo(-screenW / 2 + r, screenH / 2);
      shape.quadraticCurveTo(
        -screenW / 2,
        screenH / 2,
        -screenW / 2,
        screenH / 2 - r,
      );
      shape.lineTo(-screenW / 2, -screenH / 2 + r);
      shape.quadraticCurveTo(
        -screenW / 2,
        -screenH / 2,
        -screenW / 2 + r,
        -screenH / 2,
      );
      const screenGeometry = new THREE.ShapeGeometry(shape, 8);
      const positions = screenGeometry.attributes.position;
      const uvs = screenGeometry.attributes.uv;
      for (let i = 0; i < positions.count; i++) {
        uvs.setXY(
          i,
          positions.getX(i) / screenW + 0.5,
          positions.getY(i) / screenH + 0.5,
        );
      }
      uvs.needsUpdate = true;

      const loader = new THREE.TextureLoader();
      const loadImage = (src: string) => {
        const texture = loader.load(src);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        return texture;
      };

      const video = document.createElement("video");
      video.src = "/landing/log-flow.mp4";
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      const videoTexture = new THREE.VideoTexture(video);
      videoTexture.colorSpace = THREE.SRGBColorSpace;

      const textures: Record<ScreenId, InstanceType<typeof THREE.Texture>> = {
        dashboard: loadImage("/landing/screen-dashboard.jpg"),
        plans: loadImage("/landing/screen-plans.jpg"),
        log: videoTexture,
        stats: loadImage("/landing/screen-stats.jpg"),
      };

      const screenMaterial = new THREE.MeshBasicMaterial({
        map: textures.dashboard,
        toneMapped: false,
      });
      const screenMesh = new THREE.Mesh(screenGeometry, screenMaterial);
      screenMesh.position.z = 0.051;
      phone.add(screenMesh);

      const playVideo = () => {
        video.play().catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "NotAllowedError")
            return;
          console.error("PhoneJourney: video failed to play", error);
        });
      };

      // Screen state: what is showing, and a one-turn spin that swaps the screen while its back faces you.
      let shown: ScreenId = "dashboard";
      let stepScreen: ScreenId =
        (steps[0]?.dataset.phoneStep as ScreenId) ?? "plans";
      const spin = {
        start: 0,
        pending: null as ScreenId | null,
        active: false,
      };

      const applyScreen = (id: ScreenId) => {
        screenMaterial.map = textures[id];
        screenMaterial.needsUpdate = true;
        if (id === "log") playVideo();
        else video.pause();
      };
      const requestScreen = (id: ScreenId) => {
        if (id === shown) return;
        shown = id;
        spin.start = performance.now();
        spin.pending = id;
        spin.active = true;
      };

      // Pointer tilt and drag, from either anchor.
      const pointer = { x: 0, y: 0 };
      const drag = { active: false, startX: 0, startY: 0, yaw: 0, pitch: 0 };
      const onPointerMove = (event: PointerEvent) => {
        pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
        if (!drag.active) return;
        drag.yaw = (event.clientX - drag.startX) * 0.012;
        drag.pitch = Math.max(
          -0.6,
          Math.min(0.6, (event.clientY - drag.startY) * 0.006),
        );
      };
      const onPointerDown = (event: PointerEvent) => {
        drag.active = true;
        drag.startX = event.clientX;
        drag.startY = event.clientY;
      };
      const onPointerUp = () => {
        drag.active = false;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
      for (const anchor of [heroAnchor, sessionAnchor]) {
        anchor.addEventListener("pointerdown", onPointerDown);
        anchor.classList.add(
          "cursor-grab",
          "active:cursor-grabbing",
          "select-none",
        );
      }

      /** Marks the last step whose top has passed 60% of the viewport; it sets the screen. */
      let activeStep: HTMLElement | null = null;
      const syncActiveStep = () => {
        const line = window.innerHeight * 0.6;
        const next =
          steps
            .filter((step) => step.getBoundingClientRect().top <= line)
            .at(-1) ??
          steps[0] ??
          null;
        if (next === activeStep) return;
        activeStep = next;
        for (const step of steps) step.dataset.active = String(step === next);
        stepScreen =
          (next?.dataset.phoneStep as ScreenId | undefined) ?? "plans";
      };

      let anchorsInView = true;
      let frame = 0;
      const anchorObserver = new IntersectionObserver((entries) => {
        anchorsInView =
          entries.some((entry) => entry.isIntersecting) ||
          [heroAnchor, sessionAnchor].some((anchor) => {
            const rect = anchor.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < window.innerHeight;
          });
        canvas.style.visibility = anchorsInView ? "visible" : "hidden";
        if (anchorsInView) start();
        else video.pause();
      });
      anchorObserver.observe(heroAnchor);
      anchorObserver.observe(sessionAnchor);

      const resize = () => {
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
      };
      window.addEventListener("resize", resize);
      resize();

      /** Converts an anchor's box to the phone's world position and scale. */
      const place = (rect: DOMRect) => {
        const worldPerPx = visibleHeight / window.innerHeight;
        return {
          x: (rect.left + rect.width / 2 - window.innerWidth / 2) * worldPerPx,
          y:
            -(rect.top + rect.height / 2 - window.innerHeight / 2) * worldPerPx,
          scale: (rect.height * FILL * worldPerPx) / PHONE_HEIGHT,
        };
      };

      const tick = (time: number) => {
        frame = 0;
        if (disposed || !anchorsInView) return;

        const heroRect = heroAnchor.getBoundingClientRect();
        const sessionRect = sessionAnchor.getBoundingClientRect();
        // 0 while the session slot is below the fold, 1 once it reaches its pinned spot.
        const pinnedTop = parseFloat(getComputedStyle(sessionAnchor).top) || 0;
        const travel = smoothstep(
          clamp01(
            1 -
              (sessionRect.top - pinnedTop) / (window.innerHeight - pinnedTop),
          ),
        );

        const from = place(heroRect);
        const to = place(sessionRect);
        phone.position.set(
          lerp(from.x, to.x, travel),
          lerp(from.y, to.y, travel),
          0,
        );
        phone.scale.setScalar(lerp(from.scale, to.scale, travel));

        syncActiveStep();
        requestScreen(travel < 0.5 ? "dashboard" : stepScreen);

        let spinAngle = 0;
        if (spin.active) {
          const t = Math.min((time - spin.start) / 700, 1);
          spinAngle = (1 - Math.pow(1 - t, 4)) * Math.PI * 2;
          if (t > 0.35 && spin.pending) {
            applyScreen(spin.pending);
            spin.pending = null;
          }
          if (t >= 1) {
            spin.active = false;
            spinAngle = 0;
          }
        }

        if (!drag.active) {
          drag.yaw *= 0.92;
          drag.pitch *= 0.92;
        }
        const tilt = 1 - travel * 0.6;
        phone.rotation.set(
          lerp(HERO_POSE.x, SESSION_POSE.x, travel) +
            pointer.y * 0.12 * tilt +
            drag.pitch,
          lerp(HERO_POSE.y, SESSION_POSE.y, travel) +
            pointer.x * 0.25 * tilt +
            drag.yaw +
            spinAngle,
          lerp(HERO_POSE.z, SESSION_POSE.z, travel),
        );
        phone.position.y += Math.sin(time / 1400) * 0.02;

        renderer.render(scene, camera);
        frame = requestAnimationFrame(tick);
      };
      const start = () => {
        if (!frame) frame = requestAnimationFrame(tick);
      };

      document.documentElement.dataset.phone3d = "on";
      start();

      cleanup = () => {
        cancelAnimationFrame(frame);
        delete document.documentElement.dataset.phone3d;
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        window.removeEventListener("resize", resize);
        for (const anchor of [heroAnchor, sessionAnchor]) {
          anchor.removeEventListener("pointerdown", onPointerDown);
          anchor.classList.remove(
            "cursor-grab",
            "active:cursor-grabbing",
            "select-none",
          );
        }
        for (const step of steps) delete step.dataset.active;
        anchorObserver.disconnect();
        video.pause();
        video.removeAttribute("src");
        video.load();
        Object.values(textures).forEach((texture) => texture.dispose());
        [bodyGeometry, buttonGeometry, screenGeometry].forEach((geometry) =>
          geometry.dispose(),
        );
        bodyMaterial.dispose();
        screenMaterial.dispose();
        renderer.dispose();
        canvas.remove();
      };
    };

    void setup();
    return () => {
      disposed = true;
      cleanup();
    };
  }, [enabled]);

  return null;
}
