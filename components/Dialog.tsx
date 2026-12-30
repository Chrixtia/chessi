import { useEffect, useRef, type ReactNode } from "react";
import { sound } from "../lib/sound";
import { X } from "lucide-react";
export function Dialog({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  function dismiss() {
    sound("close");
    close();
  }
  return (
    <dialog
      aria-label={label}
      ref={ref}
      onCancel={dismiss}
      onPointerDown={(e) => {
        // A touch ending on the board may open this dialog before its click arrives.
        pressedBackdrop.current = e.target === ref.current;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === ref.current) dismiss();
      }}
    >
      <div className="inner">
        <button
          data-sound="close"
          className="close tool"
          aria-label="Close"
          onClick={close}
        >
          <X size={22} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
