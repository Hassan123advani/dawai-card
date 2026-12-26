import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Job {
  title: string;
  node: ReactNode;
}

let start: (job: Job) => void = () => {};

/**
 * Prints one thing, not the screen around it. "Save as PDF" in the print window makes the PDF,
 * and the title becomes the file name.
 */
export const printNode = (title: string, node: ReactNode) => start({ title, node });

export function PrintHost() {
  const [job, setJob] = useState<Job | null>(null);
  useEffect(() => {
    start = setJob;
  }, []);
  useEffect(() => {
    if (!job) return;
    const before = document.title;
    let gone = false;
    const done = () => {
      document.title = before;
      setJob(null);
    };
    window.addEventListener('afterprint', done, { once: true });
    document.fonts.ready.then(() => {
      if (gone) return;
      document.title = job.title;
      requestAnimationFrame(() => window.print());
    });
    return () => {
      gone = true;
      window.removeEventListener('afterprint', done);
    };
  }, [job]);
  return job ? createPortal(job.node, document.getElementById('print-root')!) : null;
}
