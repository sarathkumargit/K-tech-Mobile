// Phone home: a layered scene behind the search bar and categories that moves
// in 3D as the phone tilts, like the iPhone's Perspective Zoom.
//
// How it works:
// * Layers, back to front: a soft mint background with large blobs (still),
//   small far shopping icons, the boy (src/assets/home-person.webp, background
//   cut out), and big near shopping icons (card, bags, cart, gift…). When the phone tilts each layer slides by a
//   different amount (its data-depth, in pixels at full tilt), and that
//   difference is what reads as depth. The boy also turns a little in 3D
//   (data-turn, in degrees at full tilt), so he looks like a real figure
//   standing in the scene rather than a flat sticker.
// * The icons are 3D Fluent Emoji (Microsoft, MIT licence) from
//   src/assets/home-icons, about 5 KB each. Each also bobs gently on its own
//   (.k-float in styles.css), so the scene feels alive even when held still.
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
import bagsIcon from "@/assets/home-icons/bags.webp";
import cardIcon from "@/assets/home-icons/card.webp";
import cartIcon from "@/assets/home-icons/cart.webp";
import coinIcon from "@/assets/home-icons/coin.webp";
import giftIcon from "@/assets/home-icons/gift.webp";
import handbagIcon from "@/assets/home-icons/handbag.webp";
import parcelIcon from "@/assets/home-icons/parcel.webp";
import { cn } from "@/lib/utils";

const MAX_DEG = 14; // degrees of tilt for full movement
const EASE = 0.12; // smoothing: share of the remaining distance covered each frame
// How fast "straight" follows the way the phone is held. Kept slow, so a tilt
// you hold stays visible for a few seconds instead of drifting back at once.
const RECENTRE = 0.004;
const SWAY = 0.55; // strength of the automatic sway (1 = full tilt)

type OrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};
const DECLINED_KEY = "ktech:tilt-declined";

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

// Floating shopping icons: x / y = centre in % of the scene, size in px,
// turn = how much the icon is rotated, in degrees. Placed around the boy, not
// over his face; the lowest ones sit behind the frosted category panel and
// show through it softly.
type FloatIcon = { src: string; x: number; y: number; size: number; turn: number };
const FAR_ICONS: FloatIcon[] = [
  { src: coinIcon, x: 80, y: 19, size: 46, turn: -14 },
  { src: parcelIcon, x: 16, y: 20, size: 54, turn: 10 },
  { src: handbagIcon, x: 95, y: 40, size: 48, turn: 12 },
];
const NEAR_ICONS: FloatIcon[] = [
  { src: cardIcon, x: 86, y: 29, size: 96, turn: 18 },
  { src: bagsIcon, x: 10, y: 33, size: 100, turn: -10 },
  { src: giftIcon, x: 85, y: 45, size: 84, turn: 10 },
  { src: cartIcon, x: 13, y: 46, size: 88, turn: -8 },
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
      turn: Number(node.dataset["turn"]) || 0,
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
        let transform = `translate3d(${x}px, ${y}px, 0)`;
        if (layer.turn) {
          // Turn towards the tilt, seen with perspective: the near side grows
          // and the far side shrinks, like a real object.
          const ry = Math.round(current.x * layer.turn * 10) / 10;
          const rx = Math.round(-current.y * layer.turn * 0.7 * 10) / 10;
          transform = `perspective(600px) ${transform} rotateX(${rx}deg) rotateY(${ry}deg)`;
        }
        // Only touch the page when the position really changed.
        if (transform !== layer.shown) {
          layer.node.style.transform = transform;
          layer.shown = transform;
        }
      }
      if (visible) frame = requestAnimationFrame(draw);
    };
    // Start moving only once the page has finished loading, so the motion
    // doesn't compete with it for the phone's attention.
    let ready = document.readyState === "complete";
    const kick = () => {
      if (!frame && visible && ready) frame = requestAnimationFrame(draw);
    };
    const onLoaded = () => {
      ready = true;
      kick();
    };
    if (!ready) window.addEventListener("load", onLoaded, { once: true });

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
      window.removeEventListener("load", onLoaded);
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
        <IconLayer icons={FAR_ICONS} depth={12} />
        {/* The boy: under the search bar, his hands just above the categories.
            Turns around his feet, so his head swings the most. The photo's
            shoulders are cut off at its sides, so an oval fade softens those
            edges and the bottom. */}
        <div
          data-depth="26"
          data-turn="18"
          className="absolute inset-x-0 top-[10rem] flex origin-bottom justify-center will-change-transform"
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
        <IconLayer icons={NEAR_ICONS} depth={44} />
      </div>
      {children}
    </div>
  );
}

function IconLayer({ icons, depth }: { icons: FloatIcon[]; depth: number }) {
  return (
    <div data-depth={depth} className="absolute inset-0 will-change-transform">
      {icons.map((icon, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: `${icon.x}%`,
            top: `${icon.y}%`,
            width: icon.size,
            height: icon.size,
            transform: `translate(-50%, -50%) rotate(${icon.turn}deg)`,
          }}
        >
          <img
            src={icon.src}
            alt=""
            width={icon.size}
            height={icon.size}
            decoding="async"
            className="k-float h-full w-full drop-shadow-[0_10px_12px_rgb(20_80_60/0.28)]"
            // Each icon bobs at its own pace, so they never move in step.
            style={{
              animationDelay: `${-i * 1.3 - depth / 10}s`,
              animationDuration: `${5 + (i % 3)}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}
