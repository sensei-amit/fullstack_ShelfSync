import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTime } from './formatters.js';

const pdfMoney = (val) => `Rs. ${Number(val || 0).toFixed(2)}`;

export function downloadSalePdfInvoice(sale) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 84, 'F');

  doc.setTextColor(34, 197, 94);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('SHELFSYNC POS', 40, 38);

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Tax Invoice / Retail Receipt', 40, 56);

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(sale.invoiceNumber || 'INVOICE', 555, 38, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(formatDateTime(sale.createdAt), 555, 56, { align: 'right' });

  // Customer & Cashier Info
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.text(`Customer: ${sale.customerName || 'Walk-in Customer'}`, 40, 110);
  if (sale.customerPhone) {
    doc.text(`Phone: ${sale.customerPhone}`, 40, 126);
  }
  doc.text(`Cashier: ${sale.cashierId?.name || 'Staff'}`, 350, 110);
  doc.text(`Payment Mode: ${sale.paymentMethod}`, 350, 126);

  // Items Table
  const rows = (sale.items || []).map((item, idx) => [
    idx + 1,
    `${item.name}\n${item.sku} (${item.batchNumber || 'BATCH-01'})`,
    item.qty,
    pdfMoney(item.unitPrice),
    `${item.discountPercent || 0}%`,
    `${item.taxRate || 0}%`,
    pdfMoney(item.lineTotal),
  ]);

  autoTable(doc, {
    startY: 146,
    head: [['#', 'Item & Batch', 'Qty', 'Rate', 'Disc', 'GST', 'Total']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [248, 250, 252], fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 28, halign: 'center' },
      2: { cellWidth: 38, halign: 'right' },
      3: { cellWidth: 72, halign: 'right' },
      4: { cellWidth: 42, halign: 'right' },
      5: { cellWidth: 42, halign: 'right' },
      6: { cellWidth: 80, halign: 'right' },
    },
  });

  const finalY = (doc.lastAutoTable?.finalY || 220) + 24;
  const rightX = 555;

  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Subtotal: ${pdfMoney(sale.subtotal)}`, rightX, finalY, { align: 'right' });
  doc.text(`Discount: -${pdfMoney(sale.totalDiscount)}`, rightX, finalY + 16, { align: 'right' });
  doc.text(`Total GST: ${pdfMoney(sale.totalTax)}`, rightX, finalY + 32, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`Grand Total: ${pdfMoney(sale.grandTotal)}`, rightX, finalY + 54, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  if (sale.paymentMethod === 'CASH') {
    doc.text(
      `Tendered: ${pdfMoney(sale.paymentBreakdown?.amountTendered)} | Change: ${pdfMoney(
        sale.paymentBreakdown?.changeReturned
      )}`,
      40,
      finalY + 54
    );
  } else if (sale.paymentMethod === 'SPLIT') {
    doc.text(
      `Split -> Cash: ${pdfMoney(sale.paymentBreakdown?.cash)}, UPI: ${pdfMoney(
        sale.paymentBreakdown?.upi
      )}, Card: ${pdfMoney(sale.paymentBreakdown?.card)}`,
      40,
      finalY + 54
    );
  }

  doc.text('Thank you for shopping with ShelfSync!', 297, finalY + 95, { align: 'center' });
  doc.save(`${sale.invoiceNumber || 'shelfsync-invoice'}.pdf`);
}
