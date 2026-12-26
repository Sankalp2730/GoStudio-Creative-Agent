import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { FrameActions } from "./FrameCard.jsx";
export function Viewer({ frame, onClose, onUse }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="viewer"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={`Frame ${frame.n}`}
    >
      <img src={frame.media.url} alt={`Frame ${frame.n}, full size`} />
      <div className="viewer-bar">
        <span className="mark">{frame.n}</span>
        <FrameActions frame={frame} onUse={onUse} />
        <button className="icon" onClick={onClose} aria-label="Close">
          <X />
        </button>
      </div>
    </dialog>
  );
}
