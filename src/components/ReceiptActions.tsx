import { FileDown, MessageCircle, Printer, Share2 } from 'lucide-react';
import { useMemo } from 'react';
import { useT } from '../lib/i18n';
import { receiptPdf } from '../lib/receiptFile';
import type { Customer, Sale } from '../lib/types';
import { printNode } from './print';
import { Receipt, receiptText } from './Receipt';
import { toast } from './toast';

const save = (file: File) => {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

/** Print it, keep it as a PDF, or send it to the customer. */
export function ReceiptActions({ sale, customer }: { sale: Sale; customer: Customer | undefined }) {
  const { t } = useT();
  // Phones can hand a PDF straight to WhatsApp. Most computers cannot, so they save the file first.
  const canShare = useMemo(() => {
    try {
      return (
        Boolean(navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] })) &&
        matchMedia('(pointer: coarse)').matches
      );
    } catch {
      return false;
    }
  }, []);

  const make = async (then: (f: File) => void | Promise<void>) => {
    try {
      await then(await receiptPdf(sale, customer));
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
      toast(t('The PDF could not be made. Use Print and choose "Save as PDF"', 'PDF nahi bani. Print dabayein aur "Save as PDF" chunein'), {
        tone: 'bad',
      });
    }
  };

  return (
    <div className="modal-actions">
      <button
        type="button"
        className="btn main"
        onClick={() => printNode(`Receipt ${sale.no}`, <Receipt sale={sale} customer={customer} />)}
      >
        <Printer size={20} aria-hidden /> {t('Print', 'Print')}
      </button>
      <button
        type="button"
        className="btn"
        onClick={() =>
          make((f) => {
            save(f);
            toast(t(`${f.name} saved`, `${f.name} save ho gayi`));
          })
        }
      >
        <FileDown size={20} aria-hidden /> {t('Save PDF', 'PDF save karein')}
      </button>
      {canShare && (
        <button type="button" className="btn" onClick={() => make((f) => navigator.share({ files: [f], title: f.name }))}>
          <Share2 size={20} aria-hidden /> {t('Send the PDF', 'PDF bhejein')}
        </button>
      )}
      {customer && !customer.sample && (
        <a
          className="btn"
          href={`https://wa.me/92${customer.phone.slice(1)}?text=${encodeURIComponent(receiptText(sale))}`}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={20} aria-hidden /> {t('WhatsApp the bill', 'Bill WhatsApp karein')}
        </a>
      )}
    </div>
  );
}
