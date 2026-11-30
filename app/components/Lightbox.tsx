import { useEffect, useRef } from "react";
import { useCopy } from "./ui";
import { IcDownload } from "./icons";

/**
 * Opens one generated image at a size worth judging. Built on <dialog> so the
 * browser handles the focus trap and the Escape key, which a hand-rolled
 * overlay usually gets wrong.
 */
export function Lightbox({
  src, caption, onClose,
}: { src: string | null; caption?: string; onClose: () => void }) {
  const copy = useCopy();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (src && !el.open) el.showModal();
    if (!src && el.open) el.close();
  }, [src]);

  if (!src) return null;

  return (
    <dialog
      ref={ref}
      className="pl pl-lb"
      onClose={onClose}
      // Clicking the backdrop — anywhere that is not the image box — closes it.
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="pl-lb-box">
        {/* The bar sits above the image: along the bottom it collides with
            Shopify's own floating widget. */}
        <div className="pl-lb-bar">
          {caption && <strong>{caption}</strong>}
          <span className="pl-lb-sp">
            <a className="pl-lb-btn" href={src} download target="_blank" rel="noreferrer">
              <IcDownload size={14} /> {copy.download}
            </a>
            <button type="button" className="pl-lb-btn" onClick={onClose}>{copy.close}</button>
          </span>
        </div>
        <img src={src} alt={caption ?? ""} />
      </div>
    </dialog>
  );
}
