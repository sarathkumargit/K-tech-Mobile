// Phone home: a photo behind the category icons that shifts as the phone
// tilts, like the iPhone's Perspective Zoom.
//
// How it works:
// * The photo (src/assets/home-person.webp, background already cut out) is a
//   layer behind the icons. When the phone tilts it slides a little while the
//   icons stay still, and that difference reads as depth.
// * The layer is drawn larger than the area, so moving it never shows an edge.
// * The sensor is jittery, so the movement eases towards each new reading, and
//   the "straight" position slowly follows how the phone is being held.
// * Only transforms change, and nothing runs while the panel is off screen,
//   so scrolling stays smooth.
// * Android (and the K-Tech app) send tilt readings straight away. iPhones
//   only do after the visitor allows it, so there a small "Tilt to see 3D"
//   button asks first.
// * Off for people who turned on "Reduce motion".
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Move3d } from "lucide-react";
import personPhoto from "@/assets/home-person.webp";
import { cn } from "@/lib/utils";

const SHIFT_PX = 16; // how far the photo moves at full tilt
const MAX_DEG = 20; // degrees of tilt for full movement
const EASE = 0.1; // smoothing: share of the remaining distance covered each frame
const RECENTRE = 0.015; // how fast "straight" follows the way the phone is held

type Motion = "off" | "ask" | "on";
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
  const [motion, setMotion] = useState<Motion>("off");

  // Decide whether tilt can work here. Android sends readings straight away;
  // an iPhone sends none until the visitor allows it, so then we ask.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: coarse)").matches) return; // computers have no tilt sensor
    const DOE = window.DeviceOrientationEvent as OrientationEventWithPermission | undefined;
    if (!DOE) return;
    if (typeof DOE.requestPermission !== "function") {
      setMotion("on");
      return;
    }
    let declined = false;
    try {
      declined = localStorage.getItem(DECLINED_KEY) === "1";
    } catch {
      // storage blocked: just ask
    }
    const onReading = (e: DeviceOrientationEvent) => {
      if (e.beta == null) return;
      clearTimeout(timer);
      window.removeEventListener("deviceorientation", onReading);
      setMotion("on");
    };
    const timer = window.setTimeout(() => {
      window.removeEventListener("deviceorientation", onReading);
      if (!declined) setMotion("ask");
    }, 1000);
    window.addEventListener("deviceorientation", onReading);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("deviceorientation", onReading);
    };
  }, []);

  // Read the sensor and move the layers while turned on.
  useEffect(() => {
    if (motion !== "on") return;
    const el = panel.current;
    if (!el) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let base: { b: number; g: number } | null = null;
    let visible = true;
    let frame = 0;

    const draw = () => {
      frame = 0;
      current.x += (target.x - current.x) * EASE;
      current.y += (target.y - current.y) * EASE;
      if (layer.current) {
        layer.current.style.transform = `translate3d(${-current.x * SHIFT_PX}px, ${-current.y * SHIFT_PX}px, 0)`;
      }
      const settled =
        Math.abs(target.x - current.x) < 0.001 && Math.abs(target.y - current.y) < 0.001;
      if (!settled && visible) frame = requestAnimationFrame(draw);
    };
    const kick = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      // Left-right and forward-back, as seen on the screen (landscape swaps them).
      const angle = screen.orientation?.angle ?? 0;
      let side = e.gamma;
      let front = e.beta;
      if (angle === 90) [side, front] = [e.beta, -e.gamma];
      else if (angle === 270 || angle === -90) [side, front] = [-e.beta, e.gamma];

      if (!base) base = { b: front, g: side };
      base.b += (front - base.b) * RECENTRE;
      base.g += (side - base.g) * RECENTRE;
      target.x = clamp((side - base.g) / MAX_DEG);
      target.y = clamp((front - base.b) / MAX_DEG);
      kick();
    };

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) kick();
    });
    seen.observe(el);
    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
      seen.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [motion]);

  const askPermission = async () => {
    const DOE = window.DeviceOrientationEvent as OrientationEventWithPermission;
    try {
      const answer = await DOE.requestPermission?.();
      if (answer === "granted") {
        setMotion("on");
        return;
      }
    } catch {
      // treated as "no"
    }
    try {
      localStorage.setItem(DECLINED_KEY, "1");
    } catch {
      // storage blocked: the button comes back next visit
    }
    setMotion("off");
  };

  return (
    <div ref={panel} className={cn("relative isolate", className)}>
      {/* Fades out at the top and bottom so the photo has no hard edge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_12%,#000_70%,transparent)]"
      >
        <div ref={layer} className="absolute -inset-6 will-change-transform">
          <img
            src={personPhoto}
            alt=""
            width={581}
            height={640}
            decoding="async"
            className="mx-auto h-full w-auto object-contain object-top opacity-60 dark:opacity-45"
          />
        </div>
      </div>
      {children}
      {motion === "ask" && (
        <button
          type="button"
          onClick={askPermission}
          className="mx-auto mb-3 flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground"
        >
          <Move3d className="h-3.5 w-3.5" aria-hidden="true" />
          Tilt to see 3D
        </button>
      )}
    </div>
  );
}
