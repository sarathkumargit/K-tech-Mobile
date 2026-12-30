// Phone home: a photo behind the category icons that shifts as the phone
// tilts, like the iPhone's Perspective Zoom.
//
// How it works:
// * Two layers: a soft, blurred copy of the picture fills the whole screen
//   (home-backdrop.webp, a tiny 64 px image, so it costs almost nothing),
//   and the picture itself (home-person.webp) sits on top at screen width,
//   its top and bottom faded into the backdrop. When the phone tilts the
//   picture slides a little while the backdrop and icons stay still, and that
//   difference reads as depth.
// * The picture is drawn a little wider than the screen (by the distance it
//   can move), so tilting never shows a side edge.
// * Always on, with no button. Where the movement comes from, in order:
//   1. the tilt sensor (gyroscope), on most phones;
//   2. the accelerometer, on cheaper Android phones that have no gyroscope;
//   3. a slow automatic sway, when there is no sensor reading at all (a
//      computer, or an iPhone that hasn't allowed motion yet).
// * iPhones only share motion after the visitor allows it, and Apple only lets
//   a site ask after a tap. So the first tap anywhere on the page asks once;
//   until then (or if they say no) the photo sways on its own.
// * The sensor is jittery, so the movement eases towards each new reading, and
//   the "straight" position slowly follows how the phone is being held.
// * Only a transform changes (and only when the position really moved), and
//   nothing runs while the area is off screen, so scrolling stays smooth.
// * Still for people who turned on "Reduce motion" / "Remove animations".
import { useEffect, useRef, type ReactNode } from "react";
import personPhoto from "@/assets/home-person.webp";
import backdropPhoto from "@/assets/home-backdrop.webp";
import { cn } from "@/lib/utils";

const SHIFT_PX = 16; // how far the photo moves at full tilt
const MAX_DEG = 20; // degrees of tilt for full movement
const EASE = 0.1; // smoothing: share of the remaining distance covered each frame
const RECENTRE = 0.015; // how fast "straight" follows the way the phone is held
const SWAY = 0.55; // strength of the automatic sway (1 = full tilt)

type OrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};
const DECLINED_KEY = "ktech:tilt-declined";

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

export function TiltWallpaper({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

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

    let shown = { x: NaN, y: NaN };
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
      const x = Math.round(-current.x * SHIFT_PX * 10) / 10;
      const y = Math.round(-current.y * SHIFT_PX * 10) / 10;
      // Only touch the page when the position really changed.
      if (layer.current && (x !== shown.x || y !== shown.y)) {
        layer.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        shown = { x, y };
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

    // iPhone: ask on the first tap anywhere (Apple doesn't allow asking
    // without one). Android also has this function now, but there it answers
    // "granted" with no question, so asking is harmless.
    const DOE = window.DeviceOrientationEvent as OrientationEventWithPermission | undefined;
    let declined = false;
    try {
      declined = localStorage.getItem(DECLINED_KEY) === "1";
    } catch {
      // storage blocked: ask again next visit
    }
    const rememberDeclined = () => {
      try {
        localStorage.setItem(DECLINED_KEY, "1");
      } catch {
        // storage blocked: asks again next visit
      }
    };
    const askOnTap = () => {
      document.removeEventListener("click", askOnTap, true);
      DOE?.requestPermission?.()
        .then((answer) => {
          if (answer === "granted") listen();
          else rememberDeclined();
        })
        .catch(() => {
          // no answer: keep swaying
        });
    };

    listen(); // Android sends readings without asking
    if (typeof DOE?.requestPermission === "function" && !declined) {
      document.addEventListener("click", askOnTap, true);
    }
    kick();

    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("devicemotion", onMotion);
      document.removeEventListener("click", askOnTap, true);
      seen.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={panel} className={cn("relative isolate", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <img
          src={backdropPhoto}
          alt=""
          width={64}
          height={88}
          className="absolute inset-0 h-full w-full scale-110 object-cover blur-md"
        />
        <div ref={layer} className="absolute -inset-x-4 top-20 will-change-transform">
          <img
            src={personPhoto}
            alt=""
            width={828}
            height={1142}
            decoding="async"
            className="h-auto w-full [mask-image:linear-gradient(to_bottom,transparent,#000_8%,#000_80%,transparent)]"
          />
        </div>
      </div>
      {children}
    </div>
  );
}
