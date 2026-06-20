/**
 * InvoiceWala — app.js
 * GST Invoice Generator | Full client-side logic
 * No server. No storage. Your data stays with you.
 */

/* ──────────────────────────────────────────────
   STATE
────────────────────────────────────────────── */
let lineItems = [];
let itemCounter = 0;

const CURRENCY_SYMBOLS = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£'
};

/* ──────────────────────────────────────────────
   INIT
────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Set today's date
  const today = new Date();
  const fmt = (d) => d.toISOString().split('T')[0];
  document.getElementById('invoiceDate').value = fmt(today);

  // Set due date (+15 days)
  const due = new Date(today);
  due.setDate(due.getDate() + 15);
  document.getElementById('dueDate').value = fmt(due);

  // Default invoice number
  const invoiceNum = `INV-${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}01`;
  document.getElementById('invoiceNumber').value = invoiceNum;

  // Add 2 default line items
  addLineItem();
  addLineItem();

  // Bind all inputs for live preview
  bindAllInputs();

  // Initial render
  updatePreview();
  recalculate();
});

/* ──────────────────────────────────────────────
   LIVE INPUT BINDING
────────────────────────────────────────────── */
function bindAllInputs() {
  const ids = [
    'sellerName','sellerAddress','sellerEmail','sellerPhone','sellerGSTIN','sellerPAN',
    'clientName','clientAddress','clientEmail','clientGSTIN',
    'invoiceNumber','invoiceDate','dueDate','currency',
    'invoiceNotes','yourName','yourEmail'
  ];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updatePreview);
    if (el && (el.tagName === 'SELECT')) el.addEventListener('change', updatePreview);
  });
}

/* ──────────────────────────────────────────────
   LINE ITEMS
────────────────────────────────────────────── */
function addLineItem() {
  itemCounter++;
  const id = itemCounter;

  lineItems.push({ id, desc: '', hsn: '', qty: 1, rate: 0 });

  const container = document.getElementById('lineItems');
  const row = document.createElement('div');
  row.className = 'line-item-row';
  row.id = `item-row-${id}`;
  row.innerHTML = `
    <div class="item-col">
      <div class="item-label">Description</div>
      <input type="text" placeholder="Service / Product name"
        oninput="updateItem(${id},'desc',this.value)"
        value="${lineItems.find(i=>i.id===id).desc}" />
    </div>
    <div class="item-col">
      <div class="item-label">HSN/SAC</div>
      <input type="text" placeholder="998313"
        oninput="updateItem(${id},'hsn',this.value)"
        value="${lineItems.find(i=>i.id===id).hsn}" />
    </div>
    <div class="item-col">
      <div class="item-label">Qty</div>
      <input type="number" placeholder="1" min="0" step="0.01"
        oninput="updateItem(${id},'qty',this.value)"
        value="1" />
    </div>
    <div class="item-col">
      <div class="item-label">Rate</div>
      <input type="number" placeholder="0.00" min="0" step="0.01"
        oninput="updateItem(${id},'rate',this.value)"
        value="" />
    </div>
    <div class="item-col">
      <div class="item-label">Amount</div>
      <div class="item-amount" id="item-amount-${id}">₹0.00</div>
    </div>
    <button class="btn-remove-item" onclick="removeLineItem(${id})" title="Remove">×</button>
  `;
  container.appendChild(row);
}

function updateItem(id, field, value) {
  const item = lineItems.find(i => i.id === id);
  if (!item) return;

  if (field === 'qty' || field === 'rate') {
    item[field] = parseFloat(value) || 0;
  } else {
    item[field] = value;
  }

  const amount = (item.qty || 0) * (item.rate || 0);
  const sym = getCurrencySymbol();
  const amountEl = document.getElementById(`item-amount-${id}`);
  if (amountEl) amountEl.textContent = `${sym}${formatNum(amount)}`;

  recalculate();
  updatePreviewTable();
}

function removeLineItem(id) {
  lineItems = lineItems.filter(i => i.id !== id);
  const row = document.getElementById(`item-row-${id}`);
  if (row) row.remove();
  recalculate();
  updatePreviewTable();
}

/* ──────────────────────────────────────────────
   CALCULATIONS
────────────────────────────────────────────── */
function recalculate() {
  const sym = getCurrencySymbol();
  const currency = document.getElementById('currency').value;

  const subtotal = lineItems.reduce((sum, item) => sum + (item.qty * item.rate), 0);

  const discountPct = parseFloat(document.getElementById('discountPct').value) || 0;
  const discountAmt = subtotal * (discountPct / 100);
  const afterDiscount = subtotal - discountAmt;

  const gstType = document.getElementById('gstType').value;
  const gstRate = parseFloat(document.getElementById('gstRate').value) || 0;
  const gstAmount = afterDiscount * (gstRate / 100);

  const total = afterDiscount + gstAmount;

  // Update sidebar summary
  document.getElementById('sumSubtotal').textContent = `${sym}${formatNum(subtotal)}`;

  const discountRow = document.getElementById('discountRow');
  if (discountPct > 0) {
    discountRow.classList.remove('hidden');
    document.getElementById('sumDiscount').textContent = `-${sym}${formatNum(discountAmt)}`;
  } else {
    discountRow.classList.add('hidden');
  }

  // GST rows
  const gstRow1 = document.getElementById('gstRow1');
  const gstRow2 = document.getElementById('gstRow2');

  if (gstType === 'none' || gstRate === 0) {
    gstRow1.classList.add('hidden');
    gstRow2.classList.add('hidden');
  } else if (gstType === 'igst') {
    gstRow1.classList.remove('hidden');
    gstRow2.classList.add('hidden');
    document.getElementById('gstLabel1').textContent = `IGST (${gstRate}%)`;
    document.getElementById('sumGST1').textContent = `${sym}${formatNum(gstAmount)}`;
  } else if (gstType === 'cgst_sgst') {
    gstRow1.classList.remove('hidden');
    gstRow2.classList.remove('hidden');
    document.getElementById('gstLabel1').textContent = `CGST (${gstRate/2}%)`;
    document.getElementById('sumGST1').textContent = `${sym}${formatNum(gstAmount/2)}`;
    document.getElementById('gstLabel2').textContent = `SGST (${gstRate/2}%)`;
    document.getElementById('sumGST2').textContent = `${sym}${formatNum(gstAmount/2)}`;
  }

  document.getElementById('sumTotal').textContent = `${sym}${formatNum(total)}`;
  const words = currency === 'INR'
    ? toIndianWords(Math.round(total))
    : `${currency} ${formatNum(total)} Only`;
  document.getElementById('sumWords').textContent = words;

  // Update preview totals
  updatePreviewTotals(subtotal, discountAmt, discountPct, gstAmount, gstType, gstRate, total, words, sym);
}

/* ──────────────────────────────────────────────
   LIVE PREVIEW UPDATES
────────────────────────────────────────────── */
function updatePreview() {
  const sym = getCurrencySymbol();

  // Seller
  setPreview('sellerName', 'sellerName', 'Your Business Name');
  setPreview('sellerName', 'fromName', 'Your Business Name');
  setPreview('sellerAddress', 'sellerAddress', 'Your Address');
  setPreview('sellerAddress', 'fromAddress', 'Your Address');

  const sEmail = val('sellerEmail');
  const sPhone = val('sellerPhone');
  const sGSTIN = val('sellerGSTIN');
  const sPAN = val('sellerPAN');

  setText('prev-sellerEmail', sEmail);
  setText('prev-sellerPhone', sPhone ? `Ph: ${sPhone}` : '');
  setText('prev-sellerGSTIN', sGSTIN ? `GSTIN: ${sGSTIN.toUpperCase()}` : '');
  setText('prev-sellerPAN', sPAN ? `PAN: ${sPAN.toUpperCase()}` : '');
  setText('prev-fromGSTIN', sGSTIN ? `GSTIN: ${sGSTIN.toUpperCase()}` : '');

  // Client
  setPreview('clientName', 'clientName', 'Client Name');
  setPreview('clientAddress', 'clientAddress', '');
  const cEmail = val('clientEmail');
  const cGSTIN = val('clientGSTIN');
  setText('prev-clientEmail', cEmail);
  setText('prev-clientGSTIN', cGSTIN ? `GSTIN: ${cGSTIN.toUpperCase()}` : '');

  // Invoice Meta
  setPreview('invoiceNumber', 'invoiceNumber', 'INV-2025-001');
  const invDate = val('invoiceDate');
  const dueDate = val('dueDate');
  setText('prev-invoiceDate', invDate ? formatDate(invDate) : '—');
  setText('prev-dueDate', dueDate ? formatDate(dueDate) : '—');
  setText('prev-currency', val('currency') || 'INR');

  // Notes
  setPreview('invoiceNotes', 'notes', 'Payment due in 15 days.');

  // Footer
  setPreview('yourName', 'yourName', '—');
  setPreview('yourEmail', 'yourEmail', '—');

  // Update currency in amounts
  recalculate();
  updatePreviewTable();
}

function updatePreviewTable() {
  const sym = getCurrencySymbol();
  const tbody = document.getElementById('prev-lineItems');
  if (!tbody) return;

  if (lineItems.length === 0) {
    tbody.innerHTML = `<tr class="empty-row">
      <td colspan="6" style="text-align:center;color:#b0b8c9;padding:24px;">Add items in the form</td>
    </tr>`;
    return;
  }

  tbody.innerHTML = lineItems.map((item, idx) => {
    const amount = (item.qty || 0) * (item.rate || 0);
    return `<tr>
      <td>${idx + 1}</td>
      <td>${escHtml(item.desc) || '<span style="color:#ccc">—</span>'}</td>
      <td>${escHtml(item.hsn) || '—'}</td>
      <td style="text-align:right">${item.qty}</td>
      <td style="text-align:right">${sym}${formatNum(item.rate)}</td>
      <td class="col-amount">${sym}${formatNum(amount)}</td>
    </tr>`;
  }).join('');
}

function updatePreviewTotals(subtotal, discountAmt, discountPct, gstAmount, gstType, gstRate, total, words, sym) {
  setText('prev-subtotal', `${sym}${formatNum(subtotal)}`);

  const discRow = document.getElementById('prev-discountRow');
  if (discountPct > 0) {
    discRow?.classList.remove('hidden');
    setText('prev-discountLabel', `Discount (${discountPct}%)`);
    setText('prev-discount', `-${sym}${formatNum(discountAmt)}`);
  } else {
    discRow?.classList.add('hidden');
  }

  const pGstRow1 = document.getElementById('prev-gstRow1');
  const pGstRow2 = document.getElementById('prev-gstRow2');

  if (gstType === 'none' || gstRate === 0) {
    pGstRow1?.classList.add('hidden');
    pGstRow2?.classList.add('hidden');
  } else if (gstType === 'igst') {
    pGstRow1?.classList.remove('hidden');
    pGstRow2?.classList.add('hidden');
    setText('prev-gstLabel1', `IGST (${gstRate}%)`);
    setText('prev-gst1', `${sym}${formatNum(gstAmount)}`);
  } else {
    pGstRow1?.classList.remove('hidden');
    pGstRow2?.classList.remove('hidden');
    setText('prev-gstLabel1', `CGST (${gstRate/2}%)`);
    setText('prev-gst1', `${sym}${formatNum(gstAmount/2)}`);
    setText('prev-gstLabel2', `SGST (${gstRate/2}%)`);
    setText('prev-gst2', `${sym}${formatNum(gstAmount/2)}`);
  }

  setText('prev-total', `${sym}${formatNum(total)}`);
  setText('prev-words', words);
}

/* ──────────────────────────────────────────────
   PDF GENERATION
────────────────────────────────────────────── */
async function generatePDF() {
  // Validate
  const sellerName = val('sellerName');
  const clientName = val('clientName');
  if (!sellerName.trim()) { showToast('Please enter your business name', false); return; }
  if (!clientName.trim()) { showToast('Please enter client name', false); return; }
  if (lineItems.filter(i => i.desc.trim()).length === 0) {
    showToast('Please add at least one line item', false);
    return;
  }

  const btn = document.querySelector('.btn-primary');
  btn.textContent = '⏳ Generating PDF...';
  btn.disabled = true;

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const PAGE_W = 210;
    const MARGIN = 18;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    let y = 0;

    const sym = getCurrencySymbol();
    const currency = val('currency');
    const gstType = document.getElementById('gstType').value;
    const gstRate = parseFloat(document.getElementById('gstRate').value) || 0;
    const discountPct = parseFloat(val('discountPct')) || 0;

    const subtotal = lineItems.reduce((s, i) => s + i.qty * i.rate, 0);
    const discountAmt = subtotal * (discountPct / 100);
    const afterDiscount = subtotal - discountAmt;
    const gstAmount = afterDiscount * (gstRate / 100);
    const total = afterDiscount + gstAmount;
    const words = currency === 'INR' ? toIndianWords(Math.round(total)) : `${currency} ${formatNum(total)} Only`;

    // ── Colors (RGB)
    const inkRGB = [14, 17, 23];
    const accentRGB = [232, 121, 42];
    const mutedRGB = [113, 128, 150];
    const borderRGB = [226, 232, 240];

    // ── HEADER BAR
    doc.setFillColor(...inkRGB);
    doc.rect(0, 0, PAGE_W, 38, 'F');
    y = 14;

    // Business Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text(val('sellerName') || 'Your Business', MARGIN, y);

    // TAX INVOICE right side
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...accentRGB);
    doc.text('TAX INVOICE', PAGE_W - MARGIN, y - 4, { align: 'right' });
    doc.setFontSize(8.5);
    doc.setTextColor(200, 210, 220);
    doc.setFont('helvetica', 'normal');

    const invNo = val('invoiceNumber') || '—';
    const invDate = val('invoiceDate') ? formatDate(val('invoiceDate')) : '—';
    const invDue = val('dueDate') ? formatDate(val('dueDate')) : '—';
    doc.text(`#${invNo}  |  Date: ${invDate}  |  Due: ${invDue}`, PAGE_W - MARGIN, y + 2, { align: 'right' });

    y = 38;

    // ── ACCENT LINE
    doc.setFillColor(...accentRGB);
    doc.rect(0, y, PAGE_W * 0.6, 2.5, 'F');
    y += 8;

    // ── SELLER DETAILS (left) + GSTIN/PAN
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedRGB);
    const sellerDetails = [
      val('sellerAddress'),
      val('sellerEmail') ? `Email: ${val('sellerEmail')}` : '',
      val('sellerPhone') ? `Ph: ${val('sellerPhone')}` : '',
      val('sellerGSTIN') ? `GSTIN: ${val('sellerGSTIN').toUpperCase()}` : '',
      val('sellerPAN') ? `PAN: ${val('sellerPAN').toUpperCase()}` : '',
    ].filter(Boolean);
    sellerDetails.forEach(line => {
      doc.text(line, MARGIN, y);
      y += 4.5;
    });
    y += 4;

    // ── PARTIES
    const partiesY = y;
    // Bill From
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...accentRGB);
    doc.text('BILL FROM', MARGIN, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...inkRGB);
    doc.text(val('sellerName') || '—', MARGIN, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedRGB);
    if (val('sellerAddress')) { doc.text(val('sellerAddress'), MARGIN, y, { maxWidth: 80 }); y += 10; }
    if (val('sellerGSTIN')) { doc.text(`GSTIN: ${val('sellerGSTIN').toUpperCase()}`, MARGIN, y); y += 4.5; }

    // Bill To (right col)
    const rightX = MARGIN + CONTENT_W / 2 + 8;
    let y2 = partiesY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...accentRGB);
    doc.text('BILL TO', rightX, y2);
    y2 += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...inkRGB);
    doc.text(val('clientName') || '—', rightX, y2);
    y2 += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedRGB);
    if (val('clientAddress')) { doc.text(val('clientAddress'), rightX, y2, { maxWidth: 80 }); y2 += 10; }
    if (val('clientEmail')) { doc.text(val('clientEmail'), rightX, y2); y2 += 4.5; }
    if (val('clientGSTIN')) { doc.text(`GSTIN: ${val('clientGSTIN').toUpperCase()}`, rightX, y2); y2 += 4.5; }

    y = Math.max(y, y2) + 8;

    // ── TABLE HEADER
    const COL = {
      sno: MARGIN,
      desc: MARGIN + 10,
      hsn: MARGIN + CONTENT_W * 0.45,
      qty: MARGIN + CONTENT_W * 0.58,
      rate: MARGIN + CONTENT_W * 0.68,
      amt: MARGIN + CONTENT_W
    };

    doc.setFillColor(...inkRGB);
    doc.rect(MARGIN, y, CONTENT_W, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text('#', COL.sno + 1, y + 5);
    doc.text('DESCRIPTION', COL.desc, y + 5);
    doc.text('HSN/SAC', COL.hsn, y + 5);
    doc.text('QTY', COL.qty, y + 5);
    doc.text('RATE', COL.rate, y + 5);
    doc.text('AMOUNT', COL.amt, y + 5, { align: 'right' });
    y += 7.5;

    // ── TABLE ROWS
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    lineItems.filter(i => i.desc.trim() || i.rate > 0).forEach((item, idx) => {
      const amt = item.qty * item.rate;
      const rowH = 8;
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(MARGIN, y, CONTENT_W, rowH, 'F');
      }
      doc.setTextColor(...inkRGB);
      doc.text(String(idx + 1), COL.sno + 1, y + 5.5);
      doc.text(item.desc || '—', COL.desc, y + 5.5, { maxWidth: 60 });
      doc.text(item.hsn || '—', COL.hsn, y + 5.5);
      doc.text(String(item.qty), COL.qty, y + 5.5);
      doc.text(`${sym}${formatNum(item.rate)}`, COL.rate, y + 5.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`${sym}${formatNum(amt)}`, COL.amt, y + 5.5, { align: 'right' });
      doc.setFont('helvetica', 'normal');

      // Row border
      doc.setDrawColor(...borderRGB);
      doc.setLineWidth(0.2);
      doc.line(MARGIN, y + rowH, MARGIN + CONTENT_W, y + rowH);
      y += rowH;
    });

    y += 8;

    // ── TOTALS
    const totX = MARGIN + CONTENT_W * 0.55;
    const totW = CONTENT_W * 0.45;

    const addTotalRow = (label, val2, isBold = false, isGrand = false) => {
      if (isGrand) {
        doc.setFillColor(...inkRGB);
        doc.rect(totX, y - 1, totW, 9, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(label, totX + 3, y + 5.5);
        doc.setTextColor(...accentRGB);
        doc.text(val2, MARGIN + CONTENT_W, y + 5.5, { align: 'right' });
        y += 10;
      } else {
        doc.setFillColor(248, 250, 252);
        doc.rect(totX, y - 1, totW, 7.5, 'F');
        doc.setTextColor(...inkRGB);
        doc.setFont('helvetica', isBold ? 'bold' : 'normal');
        doc.setFontSize(8.5);
        doc.text(label, totX + 3, y + 4.5);
        doc.setTextColor(...inkRGB);
        doc.text(val2, MARGIN + CONTENT_W, y + 4.5, { align: 'right' });
        doc.setLineWidth(0.2);
        doc.setDrawColor(...borderRGB);
        doc.line(totX, y + 6.5, MARGIN + CONTENT_W, y + 6.5);
        y += 7.5;
      }
    };

    addTotalRow('Subtotal', `${sym}${formatNum(subtotal)}`);
    if (discountPct > 0) addTotalRow(`Discount (${discountPct}%)`, `-${sym}${formatNum(discountAmt)}`);
    if (gstType !== 'none' && gstRate > 0) {
      if (gstType === 'igst') {
        addTotalRow(`IGST (${gstRate}%)`, `${sym}${formatNum(gstAmount)}`);
      } else {
        addTotalRow(`CGST (${gstRate/2}%)`, `${sym}${formatNum(gstAmount/2)}`);
        addTotalRow(`SGST (${gstRate/2}%)`, `${sym}${formatNum(gstAmount/2)}`);
      }
    }
    addTotalRow('TOTAL', `${sym}${formatNum(total)}`, true, true);

    // Notes (left of totals)
    const notesY = y - 40;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...mutedRGB);
    doc.text('NOTES', MARGIN, notesY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(74, 85, 104);
    doc.text(val('invoiceNotes') || 'Thank you for your business.', MARGIN, notesY + 5.5, { maxWidth: CONTENT_W * 0.5 });

    y += 8;

    // ── AMOUNT IN WORDS
    doc.setFillColor(255, 251, 247);
    doc.setDrawColor(...accentRGB);
    doc.setLineWidth(0.5);
    doc.rect(MARGIN, y, CONTENT_W, 9, 'F');
    doc.line(MARGIN, y, MARGIN, y + 9);
    doc.setLineWidth(0.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedRGB);
    doc.text('Amount in Words:', MARGIN + 3, y + 6);
    doc.setFont('helvetica', 'bolditalic');
    doc.setTextColor(...inkRGB);
    doc.text(words, MARGIN + 36, y + 6);
    y += 17;

    // ── FOOTER
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(...borderRGB);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
    y += 8;

    // Signature
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...mutedRGB);
    doc.text('Authorised Signatory', MARGIN, y);
    y += 14;
    doc.setDrawColor(...inkRGB);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y, MARGIN + 50, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...inkRGB);
    doc.text(val('yourName') || '', MARGIN, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...mutedRGB);
    doc.text(val('yourEmail') || '', MARGIN, y);

    // Thank you + branding right
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...inkRGB);
    doc.text('Thank you for your business!', MARGIN + CONTENT_W, y - 10, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...mutedRGB);
    doc.text('Generated by InvoiceWala · invoicewala.vercel.app', MARGIN + CONTENT_W, y - 4, { align: 'right' });

    // ── SAVE
    const filename = `Invoice_${val('invoiceNumber') || 'draft'}_${val('clientName') || 'client'}.pdf`
      .replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_.-]/g, '');

    doc.save(filename);
    showToast('Invoice downloaded successfully!');

  } catch (err) {
    console.error('PDF generation error:', err);
    showToast('Failed to generate PDF. Please try again.', false);
  } finally {
    btn.innerHTML = '<span class="btn-icon">⬇</span> Download PDF Invoice';
    btn.disabled = false;
  }
}

/* ──────────────────────────────────────────────
   RESET
────────────────────────────────────────────── */
function resetForm() {
  if (!confirm('Clear all fields and start fresh?')) return;

  ['sellerName','sellerAddress','sellerEmail','sellerPhone','sellerGSTIN','sellerPAN',
   'clientName','clientAddress','clientEmail','clientGSTIN',
   'invoiceNotes','yourName','yourEmail','discountPct'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  document.getElementById('gstType').value = 'igst';
  document.getElementById('gstRate').value = '18';
  document.getElementById('currency').value = 'INR';

  // Reset dates
  const today = new Date();
  const fmt = d => d.toISOString().split('T')[0];
  document.getElementById('invoiceDate').value = fmt(today);
  const due = new Date(today);
  due.setDate(due.getDate() + 15);
  document.getElementById('dueDate').value = fmt(due);
  document.getElementById('invoiceNumber').value = `INV-${today.getFullYear()}-001`;

  // Clear line items
  lineItems = [];
  document.getElementById('lineItems').innerHTML = '';
  itemCounter = 0;
  addLineItem();
  addLineItem();

  updatePreview();
  recalculate();
  showToast('Form cleared');
}

/* ──────────────────────────────────────────────
   HELPERS
────────────────────────────────────────────── */
function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text || '';
}

function setPreview(inputId, previewId, fallback) {
  const v = val(inputId);
  setText('prev-' + previewId, v || fallback);
}

function getCurrencySymbol() {
  return CURRENCY_SYMBOLS[val('currency')] || '₹';
}

function formatNum(n) {
  const num = parseFloat(n) || 0;
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function escHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, success = true) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  const icon = toast.querySelector('.toast-icon');
  if (!toast) return;

  toastMsg.textContent = msg;
  toast.classList.remove('hidden');
  icon.style.background = success ? 'var(--success)' : '#dc2626';
  icon.textContent = success ? '✓' : '!';

  setTimeout(() => toast.classList.add('hidden'), 3500);
}

/* ──────────────────────────────────────────────
   AMOUNT IN WORDS (Indian Convention)
────────────────────────────────────────────── */
function toIndianWords(n) {
  if (n === 0) return 'Zero Rupees Only';
  if (n < 0) return 'Minus ' + toIndianWords(-n);

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen',
    'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function below100(n) {
    if (n < 20) return units[n];
    return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + units[n % 10] : '');
  }

  function below1000(n) {
    if (n < 100) return below100(n);
    return units[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + below100(n % 100) : '');
  }

  let result = '';
  if (n >= 10000000) {
    result += below1000(Math.floor(n / 10000000)) + ' Crore ';
    n %= 10000000;
  }
  if (n >= 100000) {
    result += below100(Math.floor(n / 100000)) + ' Lakh ';
    n %= 100000;
  }
  if (n >= 1000) {
    result += below1000(Math.floor(n / 1000)) + ' Thousand ';
    n %= 1000;
  }
  if (n > 0) result += below1000(n);

  return result.trim() + ' Rupees Only';
}
