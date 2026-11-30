import { useRef, useState } from "react";
import { useCopy } from "./ui";
import { IcCheck, IcSparkle } from "./icons";

/**
 * The hero element from peloa-ai.com, rebuilt for the app: a source photo in a
 * dashed frame, a dotted connector, and a fan of result cards that drift gently
 * and can be dragged. Decorative — it carries no information the page needs,
 * so it is hidden from assistive tech and it holds still when the viewer has
 * asked for reduced motion.
 */

type Card = { src: string; x: number; y: number; rot: number; z: number; delay: number };

const FALLBACK = ["/shoots/model.jpg", "/shoots/lookbook.jpg", "/shoots/sugg-1.jpg", "/shoots/lifestyle.jpg"];

function DraggableCard({ card, alt }: { card: Card; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [held, setHeld] = useState(false);

  const onDown = (e: React.PointerEvent) => {
    ref.current?.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX - drag.x, y: e.clientY - drag.y };
    setHeld(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y });
  };
  const onUp = (e: React.PointerEvent) => {
    ref.current?.releasePointerCapture(e.pointerId);
    start.current = null;
    setHeld(false);
    setDrag({ x: 0, y: 0 }); // springs back to its place in the fan
  };

  return (
    <div
      ref={ref}
      className="pl-hs-card"
      data-held={held}
      style={{
        right: `${card.x}%`,
        top: `${card.y}%`,
        zIndex: card.z,
        animationDelay: `${card.delay}s`,
        ["--rot" as string]: `${card.rot}deg`,
        ["--dx" as string]: `${drag.x}px`,
        ["--dy" as string]: `${drag.y}px`,
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <img src={card.src} alt={alt} draggable={false} loading="lazy" />
    </div>
  );
}

export function HeroShowcase({ source, results }: { source?: string | null; results?: string[] }) {
  // Defaults to the flat-lay that the sample results were generated from, so the
  // "one photo in, a shoot out" story reads correctly.
  const copy = useCopy();
  const pics = (results && results.length > 0 ? results : FALLBACK).slice(0, 4);
  // Laid out in physical coordinates inside an LTR box, so the fan keeps the
  // same shape whichever way the surrounding page reads.
  const cards: Card[] = [
    { src: pics[0] ?? FALLBACK[0], x: 28, y: 0, rot: -7, z: 3, delay: 0 },
    { src: pics[1] ?? FALLBACK[1], x: 4, y: 12, rot: 5, z: 2, delay: 0.9 },
    { src: pics[2] ?? FALLBACK[2], x: 32, y: 44, rot: 7, z: 4, delay: 1.8 },
    { src: pics[3] ?? FALLBACK[3], x: 8, y: 54, rot: -5, z: 1, delay: 2.7 },
  ];

  return (
    <div className="pl-hs" aria-hidden="true">
      <div className="pl-hs-source">
        <img src={source || "/shoots/product.jpg"} alt="" draggable={false} />
      </div>
      <svg className="pl-hs-link" viewBox="0 0 80 8" preserveAspectRatio="none">
        <line x1="0" y1="4" x2="80" y2="4" strokeDasharray="4 5" strokeWidth="1.5" />
      </svg>
      {cards.map((c, i) => <DraggableCard key={c.src + i} card={c} alt="" />)}
      <div className="pl-hs-chip">
        <span className="pl-hs-chip-t">{copy.quickProduct}</span>
        <span className="pl-hs-chip-b"><IcCheck size={13} /> {copy.nImagesReady(4)}</span>
      </div>
      <span className="pl-hs-spark"><IcSparkle size={14} /></span>
    </div>
  );
}
