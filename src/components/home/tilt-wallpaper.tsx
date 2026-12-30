// Phone home: a layered scene behind the search bar and categories that moves
// in 3D as the phone tilts, like the iPhone's Perspective Zoom.
//
// How it works:
// * Layers, back to front: a soft mint background with large blobs (still),
//   small far bubbles, the boy (src/assets/home-person.webp, background cut
//   out), and big near bubbles. When the phone tilts each layer slides by a
//   different amount (its data-depth, in pixels at full tilt), and that
//   difference is what reads as depth.
// * The bubbles are drawn with CSS (.k-bubble / .k-sphere in styles.css), so
//   they cost no downloads.
// * Always on, with no button and nothing shown on screen. Where the movement
//   comes from, in order:
//   1. the tilt sensor (gyroscope), on most phones;
//   2. the accelerometer, on cheaper Android phones that have no gyroscope;
//   3. a slow automatic sway, when there is no sensor reading at all (a
//      computer, or an iPhone that hasn't allowed motion yet).
// * Phones only send motion to secure (https) pages, so the tilt works on the
//   live site but not when testing from a computer over Wi-Fi (http://192…).
// * iPhones only share motion after the visitor allows it, and Apple only lets
//   a site ask after a tap. So if no reading has arrived after a moment, the
//   first tap anywhere on the page asks once; until then (or if they say no)
//   the scene sways on its own. Android sends readings straight away and is
//   never asked.
// * The sensor is jittery, so the movement eases towards each new reading, and
//   the "straight" position slowly follows how the phone is being held.
// * Only transforms change (and only when the position really moved), and
//   nothing runs while the scene is off screen, so scrolling stays smooth.
// * Still for people who turned on "Reduce motion" / "Remove animations".
import { useEffect, useRef, type ReactNode } from "react";
import personPhoto from "@/assets/home-person.webp";
import { cn } from "@/lib/utils";

const MAX_DEG = 20; // degrees of tilt for full movement
const EASE = 0.1; // smoothing: share of the remaining distance covered each frame
const RECENTRE = 0.015; // how fast "straight" follows the way the phone is held
const SWAY = 0.55; // strength of the automatic sway (1 = full tilt)

type OrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};
const DECLINED_KEY = "ktech:tilt-declined";

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

// Bubbles: x / y = centre in % of the scene, size in px, sphere = solid mint
// ball (otherwise a clear soap bubble). Placed around the boy, not over him.
type Bubble = { x: number; y: number; size: number; sphere?: boolean };
const FAR_BUBBLES: Bubble[] = [
  { x: 24, y: 21, size: 74 },
  { x: 73, y: 24, size: 30, sphere: true },
  { x: 90, y: 33, size: 22 },
  { x: 10, y: 47, size: 18, sphere: true },
  { x: 93, y: 55, size: 14, sphere: true },
];
const NEAR_BUBBLES: Bubble[] = [
  { x: 92, y: 18, size: 170 },
  { x: 4, y: 38, size: 150 },
  { x: 83, y: 39, size: 68, sphere: true },
];

export function TiltWallpaper({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const scene = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scene.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const layers = Array.from(el.querySelectorAll<HTMLElement>("[data-depth]")).map((node) => ({
      node,
      depth: Number(node.dataset["depth"]) || 0,
      shown: "",
    }));
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let base: { side: number; front: number } | null = null;
    let lastReading = 0; // time of the last sensor reading
    let gyroscope = false; // true once the gyroscope has given a reading
    let visible = true;
    let frame = 0;

    // A new tilt reading in degrees: left-right (side) and forward-back (front).
    const fromTilt = (side: number, front: number) => {
      // Landscape swaps the axes.
      const angle = screen.orientation?.angle ?? 0;
      if (angle === 90) [side, front] = [front, -side];
      else if (angle === 270 || angle === -90) [side, front] = [-front, side];
      if (!base) base = { side, front };
      base.side += (side - base.side) * RECENTRE;
      base.front += (front - base.front) * RECENTRE;
      target.x = clamp((side - base.side) / MAX_DEG);
      target.y = clamp((front - base.front) / MAX_DEG);
      lastReading = performance.now();
      kick();
    };

    // 1. Gyroscope-based orientation.
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      gyroscope = true;
      fromTilt(e.gamma, e.beta);
    };
    // 2. Accelerometer only (no gyroscope): work the tilt out from the
    // direction of gravity. Ignored once the gyroscope has given a reading.
    const onMotion = (e: DeviceMotionEvent) => {
      if (gyroscope) return;
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null || g.y == null || g.z == null) return;
      const side = (Math.atan2(-g.x, Math.hypot(g.y, g.z)) * 180) / Math.PI;
      const front = (Math.atan2(g.y, g.z) * 180) / Math.PI;
      fromTilt(side, front);
    };

    const draw = (now: number) => {
      frame = 0;
      // 3. No reading yet, or none for a while: sway slowly on our own.
      if (!lastReading || now - lastReading > 1500) {
        const t = now / 1000;
        target.x = Math.sin(t * 0.45) * SWAY;
        target.y = Math.sin(t * 0.31 + 1) * SWAY * 0.7;
      }
      current.x += (target.x - current.x) * EASE;
      current.y += (target.y - current.y) * EASE;
      for (const layer of layers) {
        const x = Math.round(-current.x * layer.depth * 10) / 10;
        const y = Math.round(-current.y * layer.depth * 10) / 10;
        const transform = `translate3d(${x}px, ${y}px, 0)`;
        // Only touch the page when the position really changed.
        if (transform !== layer.shown) {
          layer.node.style.transform = transform;
          layer.shown = transform;
        }
      }
      if (visible) frame = requestAnimationFrame(draw);
    };
    const kick = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) kick();
      else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    seen.observe(el);

    const listen = () => {
      window.addEventListener("deviceorientation", onOrientation);
      window.addEventListener("devicemotion", onMotion);
    };
    listen(); // Android sends readings without asking

    // iPhone: no readings until allowed, and Apple only lets a site ask after
    // a tap. So if nothing has arrived after a moment, ask on the first tap.
    const DOE = window.DeviceOrientationEvent as OrientationEventWithPermission | undefined;
    let declined = false;
    try {
      declined = localStorage.getItem(DECLINED_KEY) === "1";
    } catch {
      // storage blocked: ask again next visit
    }
    const askOnTap = () => {
      document.removeEventListener("click", askOnTap, true);
      if (lastReading) return; // readings arrived meanwhile: nothing to ask
      DOE?.requestPermission?.()
        .then((answer) => {
          if (answer === "granted") listen();
          else {
            try {
              localStorage.setItem(DECLINED_KEY, "1");
            } catch {
              // storage blocked: asks again next visit
            }
          }
        })
        .catch(() => {
          // no answer: keep swaying
        });
    };
    const askTimer = window.setTimeout(() => {
      if (!lastReading && !declined && typeof DOE?.requestPermission === "function") {
        document.addEventListener("click", askOnTap, true);
      }
    }, 1000);
    kick();

    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("devicemotion", onMotion);
      document.removeEventListener("click", askOnTap, true);
      clearTimeout(askTimer);
      seen.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={scene} className={cn("k-home-bg relative isolate", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <BubbleLayer bubbles={FAR_BUBBLES} depth={10} />
        {/* The boy: under the search bar, his hands just above the categories. */}
        <div data-depth="6" className="absolute inset-x-0 top-[10rem] flex justify-center">
          <img
            src={personPhoto}
            alt=""
            width={502}
            height={640}
            decoding="async"
            className="h-auto w-[60%] max-w-[18rem] [mask-image:linear-gradient(to_bottom,#000_82%,transparent)]"
          />
        </div>
        <BubbleLayer bubbles={NEAR_BUBBLES} depth={26} />
      </div>
      {children}
    </div>
  );
}

function BubbleLayer({ bubbles, depth }: { bubbles: Bubble[]; depth: number }) {
  return (
    <div data-depth={depth} className="absolute inset-0">
      {bubbles.map((b, i) => (
        <span
          key={i}
          className={cn("absolute rounded-full", b.sphere ? "k-sphere" : "k-bubble")}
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
