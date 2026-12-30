import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BUSINESS } from '../../lib/business';

/**
 * Prints one document. Renders `node` into a print-only container, opens
 * the browser's print dialog (where "Save as PDF" is available), then
 * removes it. The rest of the app is hidden by the print stylesheet.
 */
export function usePrint() {
  const [node, setNode] = useState<ReactNode>(null);
  const [fileName, setFileName] = useState<string>();

  useEffect(() => {
    if (!node) return;
    // "Save as PDF" suggests the page's title as the file name
    const title = document.title;
    if (fileName) document.title = fileName;
    const after = () => setNode(null);
    window.addEventListener('afterprint', after);
    const t = window.setTimeout(() => window.print(), 120);
    return () => {
      document.title = title;
      window.clearTimeout(t);
      window.removeEventListener('afterprint', after);
    };
  }, [node, fileName]);

  return {
    print: (doc: ReactNode, name?: string) => {
      setFileName(name);
      setNode(doc);
    },
    portal: node
      ? createPortal(
          <div className="print-root">
            {/* the empty head and foot repeat on every page, which keeps the margins */}
            <table className="print-sheet">
              <thead>
                <tr>
                  <td className="print-top" />
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="print-body">{node}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td className="print-bottom" />
                </tr>
              </tfoot>
            </table>
            <div className="print-footer">{BUSINESS.brand}</div>
          </div>,
          document.body,
        )
      : null,
  };
}
