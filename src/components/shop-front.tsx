import { getTranslations } from "next-intl/server";
import type { getOpening } from "@/server/content";
import { Blossom } from "./flowers";

const STRIPES = Array.from({ length: 9 }, (_, i) => i);

/**
 * A drawing of a salon front. While the salon is open the door stands open and the lamp is on, and the page changes
 * by itself at the minute of opening and closing. Hidden from screen readers: the status is always written beside it.
 */
export async function ShopFront({ opening, className = "" }: { opening: Awaited<ReturnType<typeof getOpening>>; className?: string }) {
  const [t, home] = await Promise.all([getTranslations("Salon"), getTranslations("Home")]);
  const isOpen = opening.status.state === "open";
  return (
    <>
      <svg data-open={isOpen} viewBox="0 0 520 430" aria-hidden="true" className={`block h-auto w-full ${className}`}>
        <ellipse cx="260" cy="405" rx="245" ry="16" fill="var(--color-petal)" opacity="0.6" />
        {/* The wall and the board with the name */}
        <path d="M62 402V120Q62 96 86 96H434Q458 96 458 120V402Z" fill="#fff" stroke="var(--color-petal)" strokeWidth="2" />
        <rect x="130" y="26" width="260" height="78" rx="39" fill="var(--color-plum)" />
        <text x="260" y="65" fill="#fff" fontSize="40" textAnchor="middle" dominantBaseline="central" className="font-serif">
          {home("shortName")}
        </text>
        {/* The window: a mirror, a shelf and a chair, with the lamp on while the salon is open */}
        <path
          d="M92 356V262Q92 190 171 190T250 262V356Z"
          className="shop-part"
          fill={isOpen ? "var(--color-blush)" : "color-mix(in srgb, var(--color-blossom) 80%, #c0c0c0)"}
          stroke="var(--color-plum)"
          strokeWidth="5"
        />
        <path d="M208 196V214" stroke="var(--color-plum)" strokeWidth="2.5" />
        <circle cx="208" cy="236" r="34" fill="#fff" className="shop-part" opacity={isOpen ? 0.9 : 0} />
        <path d="M194 230Q194 213 208 213T222 230Z" fill="var(--color-plum)" />
        <circle cx="208" cy="232" r="5" className="shop-part" fill={isOpen ? "var(--color-petal)" : "var(--color-plum)"} />
        <path
          d="M114 300V262Q114 214 150 214T186 262V300Z"
          className="shop-part"
          fill={isOpen ? "var(--color-rose)" : "color-mix(in srgb, var(--color-blossom) 75%, var(--color-plum))"}
          stroke="var(--color-blossom)"
          strokeWidth="3"
        />
        <path
          d="M130 282L160 236M146 290L170 252"
          stroke="#fff"
          className="shop-part"
          opacity={isOpen ? 1 : 0.35}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M106 306H194" stroke="var(--color-berry)" strokeWidth="6" strokeLinecap="round" />
        <path d="M116 303V286Q116 281 121 281T126 286V303ZM132 303V292H142V303Z" fill="var(--color-berry)" />
        <path d="M232 262Q240 262 239 271L235 310H196Q188 310 188 303T196 296H221L223 271Q224 262 232 262Z" fill="var(--color-plum)" />
        <path d="M212 311V338M194 342H230" stroke="var(--color-plum)" strokeWidth="5" strokeLinecap="round" />
        {/* Inside the doorway: a lit room with flowers on a table, seen when the door is open */}
        <path d="M292 402V262Q292 190 357 190T422 262V402Z" fill="var(--color-plum)" />
        <path d="M302 402V263Q302 200 357 200T412 263V402Z" fill="var(--color-blush)" />
        <path d="M302 372H412V402H302Z" fill="var(--color-petal)" />
        <path d="M322 350H372M330 350V384M364 350V384" stroke="var(--color-berry)" strokeWidth="5" strokeLinecap="round" />
        <path d="M340 348V336H354V348Z" fill="var(--color-plum)" />
        <Blossom x={347} y={328} size={0.17} />
        {/* The door turns on its right side */}
        <g className="door-leaf" style={{ transform: isOpen ? "scaleX(0.2)" : "none" }}>
          <path d="M302 402V263Q302 200 357 200T412 263V402Z" fill="var(--color-plum)" />
          <path d="M314 352V264Q314 210 357 210T400 264V352Z" fill="color-mix(in srgb, var(--color-blossom) 65%, #fff)" />
          <path d="M326 262Q328 232 348 224" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <circle cx="316" cy="372" r="6" fill="var(--color-petal)" />
        </g>
        <g className="door-sign">
          <path d="M357 232L322 264M357 232L392 264" stroke="var(--color-deep)" strokeWidth="2.5" />
          <circle cx="357" cy="232" r="4" fill="var(--color-deep)" />
          <rect x="313" y="262" width="88" height="42" rx="12" fill={isOpen ? "var(--color-plum)" : "#fff"} stroke="var(--color-deep)" strokeWidth="2.5" />
          <text x="357" y="283" fill={isOpen ? "#fff" : "var(--color-deep)"} fontSize="19" fontWeight="600" textAnchor="middle" dominantBaseline="central">
            {isOpen ? t("openSign") : t("closedDay")}
          </text>
        </g>
        {/* The awning */}
        {STRIPES.map((i) => (
          <path
            key={i}
            d={`M${44 + i * 48} 128H${92 + i * 48}V164A24 24 0 0 1 ${44 + i * 48} 164Z`}
            fill={i % 2 ? "var(--color-blush)" : "var(--color-petal)"}
            stroke="var(--color-blossom)"
            strokeWidth="1.5"
          />
        ))}
        <rect x="38" y="116" width="444" height="16" rx="8" fill="var(--color-berry)" />
        {/* Flowers under the window and beside the door */}
        <path d="M84 362H258L248 398Q247 402 242 402H100Q95 402 94 398Z" fill="var(--color-blossom)" />
        {[
          [104, 354, 0.26, 0],
          [138, 346, 0.32, 20],
          [174, 353, 0.27, 45],
          [208, 345, 0.33, 10],
          [240, 355, 0.25, 30],
        ].map(([x, y, size, turn]) => (
          <Blossom key={x} x={x!} y={y!} size={size!} turn={turn} />
        ))}
        <path
          d="M474 362C470 330 480 300 474 268M474 340C462 326 456 318 452 304M475 326C486 316 494 306 498 292"
          fill="none"
          stroke="var(--color-blossom)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Blossom x={474} y={262} size={0.42} />
        <Blossom x={450} y={300} size={0.3} turn={25} />
        <Blossom x={499} y={290} size={0.3} turn={50} />
        <path d="M448 360H500L493 400Q492 404 487 404H461Q456 404 455 400Z" fill="var(--color-plum)" />
      </svg>
    </>
  );
}
