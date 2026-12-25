import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Prints one document. Renders `node` into a print-only container, opens
 * the browser's print dialog (where "Save as PDF" is available), then
 * removes it. The rest of the app is hidden by the print stylesheet.
 */
export function usePrint() {
  const [node, setNode] = useState<ReactNode>(null);

  useEffect(() => {
    if (!node) return;
    const after = () => setNode(null);
    window.addEventListener('afterprint', after);
    const t = window.setTimeout(() => window.print(), 120);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('afterprint', after);
    };
  }, [node]);

  return {
    print: (doc: ReactNode) => setNode(doc),
    portal: node ? createPortal(<div className="print-root">{node}</div>, document.body) : null,
  };
}
