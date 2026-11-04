import { useEffect, useRef } from "react";

// A real modal: focus is trapped by the browser, and Escape closes it.
export default function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => { if (d?.open) d.close(); }; }, []);
  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ title, body, action, onConfirm, onClose }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{body}</p>
      <div className="row end"><button className="btn" onClick={onClose} autoFocus>Cancel</button><button className="btn danger" onClick={onConfirm}>{action}</button></div>
    </Dialog>
  );
}
