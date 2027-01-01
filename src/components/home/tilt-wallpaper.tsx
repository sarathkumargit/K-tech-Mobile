// Phone home: a layered scene behind the search bar and categories that moves
// in 3D as the phone tilts, like the iPhone's Perspective Zoom.
//
// How it works:
// * Several layers move by different amounts, and that difference reads as
//   depth. Back to front:
//   1. the mint background with its soft blobs, which slides the opposite way
//      to the tilt (data-depth below zero);
//   2. small far bubbles (CSS, .k-bubble in styles.css);
//   3. the boy (src/assets/home-person.webp, background cut out), who slides
//      with the tilt and turns towards it in 3D (data-depth, data-turn);
//   4. a ring of 3D shopping icons circling him. Icons at the back of the
//      ring pass behind him, smaller and fainter; icons at the front pass in
//      front of him, bigger. Tilting tips the whole ring;
//   5. big near bubbles, which move the most.
// * The icons are 3D Fluent Emoji (Microsoft, MIT licence) from
//   src/assets/home-icons, about 5 KB each.
// * Always on, with no button, nothing shown on screen and no permission box.
//   Where the tilt comes from:
//   1. Android phones: the tilt sensor (gyroscope), or the accelerometer on
//      phones without one. Readings arrive without asking.
//   2. iPhones: Apple only shares motion with a website after the visitor
//      allows it in a pop-up, and this page never asks. Instead the scene
//      follows the visitor's finger as it moves on the screen (and the mouse
//      on a computer).
//   3. Otherwise, or when the finger lifts: a slow automatic sway, so the
//      scene is always gently moving in 3D.
// * Phones only send motion to secure (https) pages, so the sensor tilt works
//   on the live site but not when testing from a computer over Wi-Fi.
// * The sensor is jittery, so the movement eases towards each new reading, and
//   the "straight" position slowly follows how the phone is being held.
// * Only transforms change, and nothing runs while the scene is off screen,
//   so scrolling stays smooth.
// * Still (icons parked around him) for people who turned on "Reduce motion"
//   / "Remove animations".
import { useEffect, useRef, type ReactNode } from "react";
import personPhoto from "@/assets/home-person.webp";
import bagsIcon from "@/assets/home-icons/bags.webp";
import cardIcon from "@/assets/home-icons/card.webp";
import cartIcon from "@/assets/home-icons/cart.webp";
import coinIcon from "@/assets/home-icons/coin.webp";
import giftIcon from "@/assets/home-icons/gift.webp";
import handbagIcon from "@/assets/home-icons/handbag.webp";
import parcelIcon from "@/assets/home-icons/parcel.webp";
import { cn } from "@/lib/utils";

// Calm, like the iPhone's Perspective Zoom: it takes a 25 degree turn of the
// phone to reach the full (small) movement, tiny hand shake is ignored, and
// every change glides in.
const MAX_DEG = 25; // degrees of tilt for full movement
const DEAD_DEG = 0.8; // smaller changes than this (hand shake) are ignored
const SMOOTH = 0.2; // share of each new sensor reading taken in (filters jitter)
const EASE = 0.07; // smoothing: share of the remaining distance covered each frame
// How fast "straight" follows the way the phone is held. Kept slow, so a tilt
// you hold stays visible for a few seconds instead of drifting back at once.
const RECENTRE = 0.004;
const SWAY = 0.6; // strength of the automatic sway (1 = full tilt)

// The ring of icons around the boy.
const ICONS = [cardIcon, bagsIcon, coinIcon, giftIcon, cartIcon, parcelIcon, handbagIcon];
const ICON_SIZE = 64; // px at the middle of the ring; front icons grow, back ones shrink
const LAP_SECONDS = 22; // time for one full circle
const RING_TIP = 0.3; // how flat the ring looks: height / width
const RING_LEAN = -10; // degrees the ring leans when the phone is held straight

// Bubbles: x / y = centre in % of the scene, size in px.
type Bubble = { x: number; y: number; size: number };
const FAR_BUBBLES: Bubble[] = [
  { x: 22, y: 17, size: 46 },
  { x: 74, y: 15, size: 26 },
  { x: 92, y: 26, size: 34 },
  { x: 6, y: 30, size: 22 },
];
const NEAR_BUBBLES: Bubble[] = [
  { x: 95, y: 12, size: 120 },
  { x: 2, y: 41, size: 110 },
];

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
// Difference between two angles, always the short way round (-180…180).
const angleDiff = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;
// Ignores hand shake, then scales the rest to -1…1.
const toTilt = (deg: number) =>
  clamp((Math.sign(deg) * Math.max(0, Math.abs(deg) - DEAD_DEG)) / MAX_DEG);
const DEG = 180 / Math.PI;
// Tilt angles from the direction "up" as the phone sees it (x to the right,
// y to the top, z out of the screen). Unlike the raw angles Android reports,
// these stay steady when the phone is held upright.
const anglesFromUp = (x: number, y: number, z: number) => ({
  side: Math.atan2(-x, Math.hypot(y, z)) * DEG,
  front: Math.atan2(y, z) * DEG,
});
const round = (v: number) => Math.round(v * 10) / 10;

export function TiltWallpaper({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scene.current;
    const ringEl = ring.current;
    if (!el || !ringEl) return;

    const icons = Array.from(ringEl.children) as HTMLElement[];
    // Where the ring sits and how wide it is, measured from the page.
    let radius = 150;
    const measure = () => {
      radius = Math.min(ringEl.parentElement?.clientWidth ?? 360, 460) * 0.41;
    };
    measure();

    // Draws the ring for a given lap position (0…1) and tilt (-1…1 each way).
    const shownZ: string[] = [];
    const drawRing = (lap: number, tiltX: number, tiltY: number) => {
      const rx = radius;
      const ry = radius * (RING_TIP + tiltY * 0.08); // tip the ring forward / back
      const lean = ((RING_LEAN + tiltX * 5) * Math.PI) / 180; // and sideways
      const cosL = Math.cos(lean);
      const sinL = Math.sin(lean);
      icons.forEach((icon, i) => {
        const a = (lap + i / icons.length) * Math.PI * 2;
        const ox = Math.cos(a) * rx;
        const oy = Math.sin(a) * ry;
        const front = (Math.sin(a) + 1) / 2; // 0 at the back of the ring, 1 at the front
        // Front icons are nearer, so the tilt shifts them more.
        const shift = 4 + front * 14;
        const x = ox * cosL - oy * sinL - tiltX * shift;
        const y = ox * sinL + oy * cosL - tiltY * shift;
        const scale = 0.62 + front * 0.6;
        const spin = Math.cos(a) * 16;
        icon.style.transform = `translate3d(${round(x)}px, ${round(y)}px, 0) translate(-50%, -50%) scale(${Math.round(scale * 100) / 100}) rotate(${round(spin)}deg)`;
        icon.style.opacity = String(round(0.7 + front * 0.3));
        // In front of the boy (z 20) or behind him (z 5).
        const z = Math.sin(a) > 0 ? "20" : "5";
        if (shownZ[i] !== z) {
          icon.style.zIndex = z;
          shownZ[i] = z;
        }
      });
    };

    // Reduce motion: park the icons around him once, nothing moves.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawRing(0.06, 0, 0);
      return;
    }

    const layers = Array.from(el.querySelectorAll<HTMLElement>("[data-depth]")).map((node) => ({
      node,
      depth: Number(node.dataset["depth"]) || 0,
      turn: Number(node.dataset["turn"]) || 0,
      shown: "",
    }));
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let base: { side: number; front: number } | null = null;
    let lastReading = 0; // time of the last sensor reading
    let gyroscope = false; // true once the gyroscope has given a reading
    let lastFinger = 0; // time the finger (or mouse) last moved
    let visible = true;
    let frame = 0;
    let lapStart = 0;
    const lapAt = 0.06; // start where the icons were parked

    // A new tilt reading in degrees: left-right (side) and forward-back (front).
    const fromTilt = (side: number, front: number) => {
      if (!Number.isFinite(side) || !Number.isFinite(front)) return; // bad reading
      // Landscape swaps the axes.
      const angle = screen.orientation?.angle ?? 0;
      if (angle === 90) [side, front] = [front, -side];
      else if (angle === 270 || angle === -90) [side, front] = [-front, side];
      if (!base) base = { side, front };
      base.side += angleDiff(side, base.side) * RECENTRE;
      base.front += angleDiff(front, base.front) * RECENTRE;
      target.x += (toTilt(angleDiff(side, base.side)) - target.x) * SMOOTH;
      target.y += (toTilt(angleDiff(front, base.front)) - target.y) * SMOOTH;
      lastReading = performance.now();
    };

    // 1. Gyroscope-based orientation. The raw left-right angle (gamma) jumps
    // about wildly when the phone is held upright, as most people hold it, so
    // the angles are turned into the "up" direction first and read from that.
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      if (!gyroscope) base = null; // start fresh from the gyroscope's readings
      gyroscope = true;
      const b = e.beta / DEG;
      const g = e.gamma / DEG;
      const { side, front } = anglesFromUp(
        -Math.cos(b) * Math.sin(g),
        Math.sin(b),
        Math.cos(b) * Math.cos(g),
      );
      fromTilt(side, front);
    };
    // 2. Accelerometer only (no gyroscope): work the tilt out from the
    // direction of gravity. Ignored once the gyroscope has given a reading.
    const onMotion = (e: DeviceMotionEvent) => {
      if (gyroscope) return;
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null || g.y == null || g.z == null) return;
      const { side, front } = anglesFromUp(g.x, g.y, g.z);
      fromTilt(side, front);
    };

    const draw = (now: number) => {
      frame = 0;
      if (!lapStart) lapStart = now;
      // No sensor reading for a while and no finger on the screen: sway
      // slowly on our own.
      const sensor = lastReading && now - lastReading < 1500;
      const finger = lastFinger && now - lastFinger < 2500;
      if (!sensor && !finger) {
        const t = now / 1000;
        target.x = Math.sin(t * 0.45) * SWAY;
        target.y = Math.sin(t * 0.31 + 1) * SWAY * 0.7;
      }
      current.x += (target.x - current.x) * EASE;
      current.y += (target.y - current.y) * EASE;
      for (const layer of layers) {
        const x = round(-current.x * layer.depth);
        // The boy moves less up and down, so his head stays clear of the
        // search bar.
        const y = round(-current.y * layer.depth * (layer.turn ? 0.55 : 1));
        let transform = `translate3d(${x}px, ${y}px, 0)`;
        if (layer.turn) {
          // Turn towards the tilt, seen with perspective: the near side grows
          // and the far side shrinks, like a real object.
          const ry = round(current.x * layer.turn);
          const rx = round(-current.y * layer.turn * 0.7);
          transform = `perspective(900px) ${transform} rotateX(${rx}deg) rotateY(${ry}deg)`;
        }
        // Only touch the page when the position really changed.
        if (transform !== layer.shown) {
          layer.node.style.transform = transform;
          layer.shown = transform;
        }
      }
      drawRing(lapAt + (now - lapStart) / 1000 / LAP_SECONDS, current.x, current.y);
      if (visible) frame = requestAnimationFrame(draw);
    };
    // Start moving only once the page has finished loading, so the motion
    // doesn't compete with it for the phone's attention. Until then the icons
    // are parked around him.
    drawRing(0.06, 0, 0);
    let ready = document.readyState === "complete";
    const start = () => {
      if (!frame && visible && ready) frame = requestAnimationFrame(draw);
    };
    const onLoaded = () => {
      ready = true;
      start();
    };
    if (!ready) window.addEventListener("load", onLoaded, { once: true });

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) start();
      else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    seen.observe(el);
    window.addEventListener("resize", measure);

    window.addEventListener("deviceorientation", onOrientation);
    window.addEventListener("devicemotion", onMotion);

    // iPhone and computers: follow the finger / mouse. The finger tilts by how
    // far it has moved since it touched down; vertical swipes still scroll.
    let touchStart: { x: number; y: number; tx: number; ty: number } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) touchStart = { x: t.clientX, y: t.clientY, tx: current.x, ty: current.y };
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t || !touchStart || (lastReading && performance.now() - lastReading < 1500)) return;
      target.x = clamp(touchStart.tx - (t.clientX - touchStart.x) / 160);
      target.y = clamp(touchStart.ty - (t.clientY - touchStart.y) / 160);
      lastFinger = performance.now();
    };
    const onMouseMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = el.getBoundingClientRect();
      target.x = clamp(-((e.clientX - box.left) / box.width - 0.5) * 2);
      target.y = clamp(-((e.clientY - box.top) / Math.min(box.height, 700) - 0.5) * 2);
      lastFinger = performance.now();
    };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("pointermove", onMouseMove);
    start();

    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("devicemotion", onMotion);
      window.removeEventListener("load", onLoaded);
      window.removeEventListener("resize", measure);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("pointermove", onMouseMove);
      seen.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={scene} className={cn("k-home-base relative isolate", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        {/* Background blobs: a little larger than the screen, so they can
            slide against the tilt without showing an edge. */}
        <div data-depth="-12" className="k-home-bg absolute -inset-8 will-change-transform" />
        <BubbleLayer bubbles={FAR_BUBBLES} depth={6} />
        {/* The boy: under the search bar, his hands just above the categories.
            Turns around his feet, so his head swings the most. The photo's
            shoulders are cut off at its sides, so an oval fade softens those
            edges and the bottom. */}
        <div
          data-depth="14"
          data-turn="6"
          className="absolute inset-x-0 top-[10rem] z-10 flex origin-bottom justify-center will-change-transform"
        >
          <img
            src={personPhoto}
            alt=""
            width={502}
            height={640}
            decoding="async"
            fetchPriority="high"
            className="h-auto w-[60%] max-w-[18rem] drop-shadow-[0_18px_22px_rgb(20_80_60/0.25)] [mask-image:radial-gradient(ellipse_60%_72%_at_50%_36%,#000_72%,transparent_98%)]"
          />
        </div>
        {/* The ring of icons, centred on his middle. Each icon's place, size
            and whether it is in front of or behind him is set as it goes
            round (see drawRing above). */}
        <div
          ref={ring}
          className="contents [&>img]:absolute [&>img]:top-[calc(10rem+9.5rem)] [&>img]:left-1/2 [&>img]:will-change-transform"
        >
          {ICONS.map((src, i) => (
            <img
              key={i}
              src={src}
              alt=""
              width={ICON_SIZE}
              height={ICON_SIZE}
              decoding="async"
              className="drop-shadow-[0_10px_12px_rgb(20_80_60/0.28)]"
              style={{ width: ICON_SIZE, height: ICON_SIZE }}
            />
          ))}
        </div>
        <BubbleLayer bubbles={NEAR_BUBBLES} depth={26} front />
      </div>
      {children}
    </div>
  );
}

function BubbleLayer({
  bubbles,
  depth,
  front = false,
}: {
  bubbles: Bubble[];
  depth: number;
  front?: boolean;
}) {
  return (
    <div
      data-depth={depth}
      className={cn("absolute inset-0 will-change-transform", front && "z-30")}
    >
      {bubbles.map((b, i) => (
        <span
          key={i}
          className="k-bubble absolute rounded-full"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: b.size,
            height: b.size,
            transform: "translate(-50%, -50%)",
          }}
        />
      ))}
    </div>
  );
}
