/* =============================================
   CREDIT NOTES v1.0
   Cancellation / Refund Credit Notes
   Invoice cancel → Charges (payable) + Refund
   ============================================= */

let cnSearchQuery = '';
let cnFilters = { financial_year: '' };

const CN_REASONS = [
    'Ticket Cancelled',
    'Booking Cancelled',
    'Service Not Availed',
    'Date Change / Reschedule',
    'Price Difference',
    'Other'
];

// GST rates for cancellation charges (per GST law, services @ 18%)
const CN_CHARGE_GST_RATES = [
    { label: 'No GST (0%)', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18% (Default)', value: 18 }
];

// ============================================
// LIST PAGE
// ============================================
function renderCreditNotes() {
    const creditNotes = DB.searchCreditNotes(cnSearchQuery, cnFilters);
    const fys = [...new Set(DB.getActiveCreditNotes().map(c => c.financial_year))].filter(Boolean).sort().reverse();

    const totalRefund = creditNotes.reduce((s, c) => s + (c.refund_amount || 0), 0);
    const totalCharges = creditNotes.reduce((s, c) => s + (c.cancellation_charges || 0), 0);
    const totalOriginal = creditNotes.reduce((s, c) => s + (c.original_amount || 0), 0);

    const container = document.getElementById('page-creditNotes');
    container.innerHTML = `
        <div class="page-header">
            <div class="page-header-title">
                <h1>Credit Notes</h1>
                <p>${creditNotes.length} credit notes</p>
            </div>
            <div class="btn-group">
                <button class="btn btn-secondary" onclick="exportCreditNotesExcel()">
                    <span class="material-icons-round">download</span> Excel
                </button>
                <button class="btn btn-secondary" onclick="exportCreditNotesPDF()" style="background:#dc2626;color:white">
                    <span class="material-icons-round">picture_as_pdf</span> PDF
                </button>
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:16px">
            <div style="background:linear-gradient(135deg,#e3f2fd,#bbdefb);padding:14px;border-radius:10px">
                <div style="font-size:11px;color:#1565c0;font-weight:600">📄 Total Credit Notes</div>
                <div style="font-size:20px;font-weight:800;color:#0d47a1;margin-top:4px">${creditNotes.length}</div>
            </div>
            <div style="background:linear-gradient(135deg,#fff3e0,#ffe0b2);padding:14px;border-radius:10px">
                <div style="font-size:11px;color:#e65100;font-weight:600">💰 Original Amount</div>
                <div style="font-size:18px;font-weight:800;color:#bf360c;margin-top:4px">${formatCurrency(totalOriginal)}</div>
            </div>
            <div style="background:linear-gradient(135deg,#ffebee,#ffcdd2);padding:14px;border-radius:10px">
                <div style="font-size:11px;color:#c62828;font-weight:600">✂️ Cancellation Charges</div>
                <div style="font-size:18px;font-weight:800;color:#b71c1c;margin-top:4px">${formatCurrency(totalCharges)}</div>
            </div>
            <div style="background:linear-gradient(135deg,#e8f5e9,#c8e6c9);padding:14px;border-radius:10px">
                <div style="font-size:11px;color:#2e7d32;font-weight:600">↩️ Total Refund</div>
                <div style="font-size:18px;font-weight:800;color:#1b5e20;margin-top:4px">${formatCurrency(totalRefund)}</div>
            </div>
        </div>

        <div class="filter-row">
            <input type="text" placeholder="🔍 Search CN no, customer, invoice..." value="${cnSearchQuery}" onkeyup="cnSearchQuery=this.value; renderCreditNotes()" style="flex:1">
            <select onchange="cnFilters.financial_year=this.value; renderCreditNotes()">
                <option value="">All Years</option>
                ${fys.map(f => `<option value="${f}" ${cnFilters.financial_year===f?'selected':''}>FY ${f}</option>`).join('')}
            </select>
        </div>

        <div class="card">
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>CN No</th>
                            <th class="hide-mobile">Date</th>
                            <th>Customer</th>
                            <th class="hide-mobile">Invoice</th>
                            <th class="text-right">Refund</th>
                            <th class="text-right hide-mobile">Original</th>
                            <th class="text-right hide-mobile">Charges</th>
                            <th class="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${creditNotes.length === 0 ? `
                            <tr><td colspan="8"><div class="empty-state"><span class="material-icons-round">receipt_long</span><p>No credit notes yet</p><p style="font-size:12px;color:var(--text-muted)">Invoice page se "Credit Note" button dabao</p></div></td></tr>
                        ` : creditNotes.map(cn => `
                            <tr onclick="viewCreditNote('${cn.id}')" style="cursor:pointer">
                                <td><strong style="font-family:monospace;font-size:11px;color:var(--primary)">${cn.cn_number}</strong></td>
                                <td class="hide-mobile">${formatDate(cn.cn_date)}</td>
                                <td>${toProperCase(cn.customer_name)}</td>
                                <td class="hide-mobile" style="font-family:monospace;font-size:11px">${cn.invoice_number || '-'}</td>
                                <td class="text-right" style="color:var(--success);font-weight:800;font-size:15px">${formatCurrency(cn.refund_amount)}</td>
                                <td class="text-right hide-mobile">${formatCurrency(cn.original_amount)}</td>
                                <td class="text-right hide-mobile" style="color:var(--danger)">${formatCurrency(cn.cancellation_charges)}</td>
                                <td class="text-right" onclick="event.stopPropagation()">
                                    <div class="table-actions">
                                        <button class="btn-sm btn-view" onclick="viewCreditNote('${cn.id}')">View</button>
                                        <button class="btn-sm btn-del" onclick="deleteCreditNoteAction('${cn.id}')">Del</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// ============================================
// CREATE CREDIT NOTE (from Invoice)
// ============================================
function openCreditNoteForm(invoiceId) {
    const inv = DB.getInvoiceById(invoiceId);
    if (!inv) { showToast('Invoice not found!', 'error'); return; }
    if (inv.cancelled) { showToast('⚠️ Is invoice ka credit note already bana hai!', 'warning'); return; }

    const cnNumber = DB.getNextCNNumber();
    const original = parseFloat(inv.grand_total) || 0;

    const modal = document.getElementById('modalContent');
    const container = document.getElementById('modalContainer');

    // Original invoice tax details (for exact GST reversal)
    const invTax = {
        taxable: parseFloat(inv.taxable_amount) || 0,
        cgst: parseFloat(inv.cgst_amount) || 0,
        sgst: parseFloat(inv.sgst_amount) || 0,
        igst: parseFloat(inv.igst_amount) || 0,
        total: parseFloat(inv.total_tax) || 0
    };

    modal.innerHTML = `
        <div class="modal-header" style="background:linear-gradient(135deg,#f59e0b,#d97706);color:white">
            <h2 style="color:white">
                <span class="material-icons-round" style="vertical-align:middle">receipt_long</span>
                Create Credit Note
            </h2>
            <button class="modal-close" style="color:white" onclick="closeModal()">&times;</button>
        </div>
        <div class="modal-body">
            <div style="background:#fff8e6;padding:12px;border-radius:8px;margin-bottom:15px;border:1px dashed #ffa500;font-size:13px">
                <div><strong>Invoice:</strong> <span style="font-family:monospace;color:var(--primary);font-weight:700">${inv.invoice_number}</span> (${formatDate(inv.invoice_date)})</div>
                <div style="margin-top:4px"><strong>Customer:</strong> ${toProperCase(inv.customer_name)}</div>
                <div style="margin-top:4px"><strong>Original Amount:</strong> <span style="font-weight:800;color:var(--primary)">${formatCurrency(original)}</span></div>
                <div style="margin-top:4px;font-size:11px;color:#666">Invoice Tax: CGST ${formatCurrency(invTax.cgst)} | SGST ${formatCurrency(invTax.sgst)} | IGST ${formatCurrency(invTax.igst)} (exact reversal)</div>
            </div>

            <div class="form-row">
                <div class="form-group">
                    <label>Credit Note No.</label>
                    <input type="text" id="cnNumber" value="${cnNumber}" style="font-family:monospace;font-weight:700;color:var(--primary)">
                </div>
                <div class="form-group">
                    <label>CN Date *</label>
                    <input type="date" id="cnDate" value="${getTodayISO()}" required>
                </div>
            </div>

            <div class="form-row">
                <div class="form-group">
                    <label>Credited Amount ₹ *</label>
                    <input type="number" id="cnCredited" step="0.01" min="0" max="${original}" value="${original}" oninput="calcCNRefund()" style="font-weight:700">
                    <small class="input-hint">Full amount ya partial amount (part cancellation ke liye)</small>
                </div>
                <div class="form-group">
                    <label>Refund Amount ₹</label>
                    <input type="text" id="cnRefund" readonly value="${formatCurrency(original)}" style="font-weight:800;color:var(--success);background:#e8f5e9">
                    <small class="input-hint">Credited − Charges (auto)</small>
                </div>
            </div>

            <div class="form-row">
                <div class="form-group">
                    <label>Cancellation Charges (Payable) ₹ *</label>
                    <input type="number" id="cnCharges" step="0.01" min="0" value="" placeholder="0.00" oninput="calcCNRefund()" style="font-weight:700">
                    <small class="input-hint">Customer se katne wale charges (e.g. ₹20)</small>
                </div>
                <div class="form-group">
                    <label>GST on Cancellation Charges</label>
                    <select id="cnChargeGST">
                        ${CN_CHARGE_GST_RATES.map(r => `<option value="${r.value}" ${r.value===18?'selected':''}>${r.label}</option>`).join('')}
                    </select>
                    <small class="input-hint">Charges pe applicable GST rate</small>
                </div>
            </div>

            <div class="form-group">
                <label>Reason</label>
                <select id="cnReason" onchange="document.getElementById('cnReasonCustom').style.display = this.value === 'Other' ? 'block' : 'none'">
                    <option value="Ticket Cancelled" selected>Ticket Cancelled</option>
                    <option value="Booking Cancelled">Booking Cancelled</option>
                    <option value="Service Not Availed">Service Not Availed</option>
                    <option value="Date Change / Reschedule">Date Change / Reschedule</option>
                    <option value="Price Difference">Price Difference</option>
                    <option value="Other">Other</option>
                </select>
                <input type="text" id="cnReasonCustom" value="" placeholder="Custom reason (Other select kare toh yahan type karein)" style="display:none;margin-top:5px" oninput="document.getElementById('cnReason').value='Other'">
            </div>

            <div class="form-group">
                <label>Notes</label>
                <textarea id="cnNotes" rows="2" placeholder="e.g. Ticket cancelled, 20% charges applied..."></textarea>
            </div>

            <div style="background:#ffebee;padding:10px;border-radius:6px;font-size:12px;color:#c62828">
                ⚠️ Save karne par original invoice <strong>"Cancelled"</strong> mark ho jayega.
            </div>
        </div>
        <div class="modal-footer">
            <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
            <button class="btn btn-primary" style="background:linear-gradient(135deg,#f59e0b,#d97706)" onclick="saveCreditNote('${invoiceId}')">
                <span class="material-icons-round">receipt_long</span> Create Credit Note
            </button>
        </div>
    `;
    container.classList.remove('hidden');
}

function calcCNRefund() {
    const credited = parseFloat(document.getElementById('cnCredited')?.value) || 0;
    const charges = parseFloat(document.getElementById('cnCharges')?.value) || 0;
    const refund = Math.max(credited - charges, 0);
    const el = document.getElementById('cnRefund');
    if (el) el.value = formatCurrency(refund);
    return refund;
}

async function saveCreditNote(invoiceId) {
    const inv = DB.getInvoiceById(invoiceId);
    if (!inv) return;

    const cnNumber = document.getElementById('cnNumber').value.trim();
    const cnDate = document.getElementById('cnDate').value;
    const credited = parseFloat(document.getElementById('cnCredited')?.value) || parseFloat(inv.grand_total) || 0;
    const charges = parseFloat(document.getElementById('cnCharges').value) || 0;
    const chargeGSTRate = parseFloat(document.getElementById('cnChargeGST')?.value) || 0;
    const reason = document.getElementById('cnReasonCustom')?.value?.trim() || document.getElementById('cnReason').value;
    const notes = document.getElementById('cnNotes').value.trim();

    if (!cnNumber) { showToast('CN number required!', 'error'); return; }
    if (!cnDate) { showToast('CN date required!', 'error'); return; }

    const original = parseFloat(inv.grand_total) || 0;
    if (credited < 0 || credited > original) { showToast('Credited amount must be 0 to ' + formatCurrency(original) + '!', 'error'); return; }
    if (charges < 0) { showToast('Charges cannot be negative!', 'error'); return; }
    if (charges > credited) { showToast('Charges cannot exceed credited amount!', 'error'); return; }

    const refund = credited - charges;

    // GST on cancellation charges (payable by customer)
    const chargeGST = Math.round(charges * chargeGSTRate / 100 * 100) / 100;
    const chargeNet = charges + chargeGST;

    // Exact GST reversal from original invoice (proportional to credited amount)
    const creditRatio = original > 0 ? credited / original : 1;
    const revCGST = Math.round(((parseFloat(inv.cgst_amount) || 0) * creditRatio) * 100) / 100;
    const revSGST = Math.round(((parseFloat(inv.sgst_amount) || 0) * creditRatio) * 100) / 100;
    const revIGST = Math.round(((parseFloat(inv.igst_amount) || 0) * creditRatio) * 100) / 100;
    const revGST = Math.round(((parseFloat(inv.total_tax) || 0) * creditRatio) * 100) / 100;

    // Duplicate CN number check
    const existing = DB.getActiveCreditNotes().find(c => c.cn_number === cnNumber);
    if (existing) { showToast(`❌ CN number "${cnNumber}" already exists!`, 'error'); return; }

    const data = {
        cn_number: cnNumber,
        cn_date: cnDate,
        financial_year: getCurrentFY(),
        invoice_id: inv.id,
        invoice_number: inv.invoice_number || '',
        invoice_date: inv.invoice_date || '',
        customer_id: inv.customer_id || '',
        customer_name: inv.customer_name || '',
        customer_gst: inv.customer_gst || '',
        customer_phone: inv.customer_phone || '',
        customer_email: inv.customer_email || '',
        original_amount: credited,
        invoice_original_amount: original,
        cancellation_charges: charges,
        charge_gst_rate: chargeGSTRate,
        charge_gst: chargeGST,
        charge_net: chargeNet,
        refund_amount: refund,
        // Exact GST reversed (proportional to credited amount)
        rev_cgst: revCGST,
        rev_sgst: revSGST,
        rev_igst: revIGST,
        rev_gst: revGST,
        // Original invoice tax (for reference)
        inv_taxable: parseFloat(inv.taxable_amount) || 0,
        inv_cgst: parseFloat(inv.cgst_amount) || 0,
        inv_sgst: parseFloat(inv.sgst_amount) || 0,
        inv_igst: parseFloat(inv.igst_amount) || 0,
        inv_total_tax: parseFloat(inv.total_tax) || 0,
        reason: reason,
        notes: notes
    };

    const savedCN = DB.addCreditNote(data);

    // Mark original invoice as Cancelled (additive fields only)
    DB.updateInvoice(invoiceId, {
        cancelled: true,
        credit_note_id: savedCN.id,
        credit_note_number: savedCN.cn_number
    });

    // Firebase sync
    if (typeof FirebaseSync !== 'undefined' && FirebaseSync.initialized && FirebaseSync.userId) {
        try {
            await FirebaseSync.saveCreditNote(savedCN);
            const updatedInv = DB.getInvoiceById(invoiceId);
            if (updatedInv) await FirebaseSync.saveInvoice(updatedInv);
        } catch (e) { console.error('Firebase sync failed:', e); }
    }

    // ⭐ Auto-push credit note PDF to Google Drive (Credit Notes folder)
    if (typeof Drive !== 'undefined' && Drive.isConfigured()) {
        try {
            showToast('☁️ Uploading credit note to Drive...', 'info');
            await Drive.uploadCreditNote(savedCN.id);
        } catch (e) { console.error('Drive push failed:', e); }
    }

    showToast(`✅ Credit Note ${cnNumber} created!`, 'success');
    closeModal();
    viewCreditNote(savedCN.id);
}

// ============================================
// VIEW CREDIT NOTE
// ============================================
function viewCreditNote(id) {
    const cn = DB.getCreditNoteById(id);
    if (!cn) { showToast('Credit note not found!', 'error'); return; }

    navigateTo('creditNoteView');
    const c = document.getElementById('page-creditNoteView');

    c.innerHTML = `
        <div class="page-header">
            <div class="page-header-title">
                <h1>Credit Note</h1>
                <p style="font-family:monospace;color:var(--primary);font-weight:700">${cn.cn_number}</p>
            </div>
            <button class="btn btn-secondary" onclick="navigateTo('creditNotes')">← Back</button>
        </div>

        <div class="invoice-actions">
            <button class="btn btn-primary" onclick="downloadCreditNotePDF('${cn.id}')"><span class="material-icons-round">download</span> Download PDF</button>
            <button class="btn" style="background:#4285F4;color:white" onclick="Drive.uploadCreditNote('${cn.id}')"><span class="material-icons-round">cloud_upload</span> Drive</button>
            <button class="btn btn-secondary" onclick="printCreditNotePDF('${cn.id}')"><span class="material-icons-round">print</span> Print</button>
            <button class="btn" style="background:#25D366;color:white" onclick="shareCreditNoteWhatsApp('${cn.id}')"><span class="material-icons-round">chat</span> WhatsApp</button>
            <button class="btn" style="background:#EA4335;color:white" onclick="shareCreditNoteEmail('${cn.id}')"><span class="material-icons-round">email</span> Email</button>
            <button class="btn btn-danger" onclick="deleteCreditNoteAction('${cn.id}')"><span class="material-icons-round">delete</span> Delete</button>
        </div>

        <div class="invoice-preview">
            <div class="grid-2" style="margin-bottom:20px">
                <div>
                    <div class="section-title">Customer</div>
                    <h3 style="font-size:16px;font-weight:700">${toProperCase(cn.customer_name)}</h3>
                    ${cn.customer_gst ? `<p style="font-size:13px;color:var(--text-secondary)"><strong>GST: ${cn.customer_gst}</strong></p>` : ''}
                    ${cn.customer_phone ? `<p style="font-size:13px;color:var(--text-secondary)">📞 ${cn.customer_phone}</p>` : ''}
                </div>
                <div style="text-align:right">
                    <p>CN No: <strong>${cn.cn_number}</strong></p>
                    <p>Date: <strong>${formatDate(cn.cn_date)}</strong></p>
                    <p>FY: <strong>${cn.financial_year || ''}</strong></p>
                    <span class="badge badge-warning" style="margin-top:4px">CANCELLED / REFUND</span>
                </div>
            </div>

            <div style="background:#fff8e6;padding:12px;border-radius:8px;margin-bottom:16px;font-size:13px">
                <strong>Original Invoice:</strong> <span style="font-family:monospace;font-weight:700;color:var(--primary)">${cn.invoice_number || '-'}</span>
                ${cn.invoice_date ? `(${formatDate(cn.invoice_date)})` : ''}
                &nbsp;|&nbsp; <strong>Reason:</strong> ${cn.reason || '-'}
                ${cn.drive_file_url ? `&nbsp;|&nbsp; <a href="${cn.drive_file_url}" target="_blank" style="color:#4285F4;font-weight:600">🔗 View on Drive</a>` : ''}
            </div>

            <div class="calc-box">
                <div class="calc-row"><span class="calc-label">Original Invoice Amount:</span><span class="calc-value">${formatCurrency(cn.invoice_original_amount || cn.original_amount)}</span></div>
                <div class="calc-row"><span class="calc-label">Credited Amount:</span><span class="calc-value">${formatCurrency(cn.original_amount)}</span></div>
                <div class="calc-row"><span class="calc-label">Less: Cancellation Charges:</span><span class="calc-value" style="color:var(--danger)">− ${formatCurrency(cn.cancellation_charges)}</span></div>
                ${cn.charge_gst && cn.charge_gst > 0 ? `<div class="calc-row"><span class="calc-label">GST on Charges (${cn.charge_gst_rate}%):</span><span class="calc-value" style="color:var(--danger)">+ ${formatCurrency(cn.charge_gst)}</span></div>` : ''}
                <div class="calc-row total"><span class="calc-label">Refund Amount:</span><span class="calc-value" style="color:var(--success)">${formatCurrency(cn.refund_amount)}</span></div>
            </div>

            ${(cn.rev_gst || 0) > 0 ? `
            <div class="card card-body" style="margin-top:14px;border-left:4px solid var(--primary)">
                <div class="section-heading" style="margin-top:0;font-size:13px">
                    <span class="material-icons-round">account_balance_wallet</span> GST Reversal (from Original Invoice)
                </div>
                <div class="calc-box" style="font-size:12px">
                    <div class="calc-row"><span class="calc-label">CGST Reversed:</span><span class="calc-value">${formatCurrency(cn.rev_cgst || 0)}</span></div>
                    <div class="calc-row"><span class="calc-label">SGST Reversed:</span><span class="calc-value">${formatCurrency(cn.rev_sgst || 0)}</span></div>
                    <div class="calc-row"><span class="calc-label">IGST Reversed:</span><span class="calc-value">${formatCurrency(cn.rev_igst || 0)}</span></div>
                    <div class="calc-row total"><span class="calc-label">Total GST Reversed:</span><span class="calc-value" style="color:var(--danger)">${formatCurrency(cn.rev_gst || 0)}</span></div>
                </div>
            </div>
            ` : ''}

            <div style="display:flex;justify-content:space-between;padding:16px 0;border-top:2px solid var(--border)">
                <div>
                    <p style="font-size:12px;color:var(--text-muted)">Refund in words:</p>
                    <p style="font-size:13px;font-weight:600;font-style:italic">${numberToWords(cn.refund_amount || 0)}</p>
                </div>
                <div style="text-align:right">
                    <p style="font-size:12px;color:var(--text-muted)">Refund</p>
                    <p style="font-size:26px;font-weight:800;color:var(--success)">${formatCurrency(cn.refund_amount)}</p>
                </div>
            </div>

            ${cn.notes ? `
                <div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--border)">
                    <div class="section-title" style="font-size:12px">Notes</div>
                    <p style="font-size:13px;color:var(--text-secondary);white-space:pre-wrap">${cn.notes}</p>
                </div>
            ` : ''}
        </div>
    `;
}

// ============================================
// DELETE (soft) + un-cancel invoice
// ============================================
async function deleteCreditNoteAction(id) {
    const cn = DB.getCreditNoteById(id);
    if (!cn) return;
    if (!confirmDialog(`Delete credit note "${cn.cn_number}"?\nOriginal invoice un-cancel ho jayega.`)) return;

    DB.deleteCreditNote(id);

    // Un-cancel original invoice
    if (cn.invoice_id) {
        const inv = DB.getInvoiceById(cn.invoice_id);
        if (inv && inv.cancelled) {
            DB.updateInvoice(cn.invoice_id, {
                cancelled: false,
                credit_note_id: '',
                credit_note_number: ''
            });
            if (typeof FirebaseSync !== 'undefined' && FirebaseSync.userId) {
                const updated = DB.getInvoiceById(cn.invoice_id);
                if (updated) await FirebaseSync.saveInvoice(updated);
            }
        }
    }

    if (typeof FirebaseSync !== 'undefined' && FirebaseSync.userId) {
        try { await FirebaseSync.deleteCreditNote(id); } catch (e) {}
    }

    showToast('Deleted!', 'success');
    navigateTo('creditNotes');
}

// ============================================
// SHARE (WhatsApp / Email)
// ============================================
function shareCreditNoteWhatsApp(id) {
    const cn = DB.getCreditNoteById(id);
    if (!cn) return;
    const settings = DB.getSettings();
    const msg = `Dear ${toProperCase(cn.customer_name)},\n\nThis is to inform you that your booking has been cancelled.\n\nCredit Note No: ${cn.cn_number}\nOriginal Invoice: ${cn.invoice_number}\nCancellation Charges: ${formatCurrency(cn.cancellation_charges)}\nRefund Amount: ${formatCurrency(cn.refund_amount)}\n\nRegards,\n${settings.company_name || 'Tripzar Holidays LLP'}`;
    const phone = (cn.customer_phone || '').replace(/\D/g, '');
    const url = phone
        ? `https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
}

function shareCreditNoteEmail(id) {
    const cn = DB.getCreditNoteById(id);
    if (!cn) return;
    const settings = DB.getSettings();
    const subject = `Credit Note ${cn.cn_number} - ${settings.company_name || 'Tripzar Holidays LLP'}`;
    const body = `Dear ${toProperCase(cn.customer_name)},\n\nThis is to inform you that your booking has been cancelled.\n\nCredit Note No: ${cn.cn_number}\nOriginal Invoice: ${cn.invoice_number}\nCancellation Charges: ${formatCurrency(cn.cancellation_charges)}\nRefund Amount: ${formatCurrency(cn.refund_amount)}\n\nRegards,\n${settings.company_name || 'Tripzar Holidays LLP'}`;
    window.open(`mailto:${cn.customer_email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
}

// ============================================
// EXPORTS
// ============================================
function exportCreditNotesExcel() {
    const creditNotes = DB.searchCreditNotes(cnSearchQuery, cnFilters);
    if (creditNotes.length === 0) { showToast('No credit notes!', 'warning'); return; }

    const data = creditNotes.map((cn, idx) => ({
        'S.No': idx + 1,
        'CN No': cn.cn_number,
        'CN Date': cn.cn_date,
        'FY': cn.financial_year || '',
        'Customer': cn.customer_name,
        'Customer GST': cn.customer_gst || '',
        'Customer Phone': cn.customer_phone || '',
        'Original Invoice': cn.invoice_number || '',
        'Invoice Date': cn.invoice_date || '',
        'Refund Amount': cn.refund_amount || 0,
        'Original Amount': cn.original_amount || 0,
        'Cancellation Charges': cn.cancellation_charges || 0,
        'Charge GST': cn.charge_gst || 0,
        'CGST Reversed': cn.rev_cgst || 0,
        'SGST Reversed': cn.rev_sgst || 0,
        'IGST Reversed': cn.rev_igst || 0,
        'Total GST Reversed': cn.rev_gst || 0,
        'Reason': cn.reason || '',
        'Notes': cn.notes || ''
    }));

    // Total row (refund money is the main figure)
    const totalRefund = creditNotes.reduce((s, c) => s + (c.refund_amount || 0), 0);
    const totalOriginal = creditNotes.reduce((s, c) => s + (c.original_amount || 0), 0);
    const totalCharges = creditNotes.reduce((s, c) => s + (c.cancellation_charges || 0), 0);
    const totalChargeGST = creditNotes.reduce((s, c) => s + (c.charge_gst || 0), 0);
    const totalRevCGST = creditNotes.reduce((s, c) => s + (c.rev_cgst || 0), 0);
    const totalRevSGST = creditNotes.reduce((s, c) => s + (c.rev_sgst || 0), 0);
    const totalRevIGST = creditNotes.reduce((s, c) => s + (c.rev_igst || 0), 0);
    const totalRevGST = creditNotes.reduce((s, c) => s + (c.rev_gst || 0), 0);
    data.push({
        'S.No': '', 'CN No': 'TOTAL', 'CN Date': '', 'FY': '', 'Customer': '',
        'Customer GST': '', 'Customer Phone': '', 'Original Invoice': '', 'Invoice Date': '',
        'Refund Amount': totalRefund,
        'Original Amount': totalOriginal,
        'Cancellation Charges': totalCharges,
        'Charge GST': totalChargeGST,
        'CGST Reversed': totalRevCGST,
        'SGST Reversed': totalRevSGST,
        'IGST Reversed': totalRevIGST,
        'Total GST Reversed': totalRevGST,
        'Reason': '', 'Notes': ''
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = Array(18).fill({ wch: 16 });
    XLSX.utils.book_append_sheet(wb, ws, 'Credit Notes');
    XLSX.writeFile(wb, `Tripzar_CreditNotes_${getTodayISO()}.xlsx`);
    showToast('📊 Excel exported!', 'success');
}

function exportCreditNotesPDF() {
    const creditNotes = DB.searchCreditNotes(cnSearchQuery, cnFilters);
    if (creditNotes.length === 0) { showToast('No credit notes!', 'warning'); return; }

    if (typeof PDFExport === 'undefined') { showToast('PDF Export module not loaded!', 'error'); return; }

    const filters = {};
    if (cnSearchQuery) filters['Search'] = cnSearchQuery;
    if (cnFilters.financial_year) filters['FY'] = cnFilters.financial_year;

    const columns = [
        { key: 'sno', label: '#', width: 0.3, align: 'center' },
        { key: 'cn_number', label: 'CN No', width: 1.1 },
        { key: 'date', label: 'Date', width: 0.7 },
        { key: 'customer', label: 'Customer', width: 1.6 },
        { key: 'invoice_number', label: 'Invoice', width: 1.1 },
        { key: 'refund', label: 'Refund', width: 0.9, align: 'right', type: 'currency' },
        { key: 'original', label: 'Original', width: 0.9, align: 'right', type: 'currency' },
        { key: 'charges', label: 'Charges', width: 0.8, align: 'right', type: 'currency' },
        { key: 'revgst', label: 'GST Rev.', width: 0.7, align: 'right', type: 'currency' },
        { key: 'reason', label: 'Reason', width: 1.0 }
    ];

    const data = creditNotes.map((cn, idx) => ({
        sno: idx + 1,
        cn_number: cn.cn_number,
        date: PDFExport.formatDate(cn.cn_date),
        customer: (cn.customer_name || '').substring(0, 30),
        invoice_number: cn.invoice_number || '-',
        original: cn.original_amount || 0,
        charges: cn.cancellation_charges || 0,
        refund: cn.refund_amount || 0,
        revgst: cn.rev_gst || 0,
        reason: (cn.reason || '-').substring(0, 25)
    }));

    const totalRefund = creditNotes.reduce((s, c) => s + (c.refund_amount || 0), 0);
    const totalCharges = creditNotes.reduce((s, c) => s + (c.cancellation_charges || 0), 0);
    const totalRevGST = creditNotes.reduce((s, c) => s + (c.rev_gst || 0), 0);

    PDFExport.export({
        title: 'Credit Notes Report',
        subtitle: `Total ${creditNotes.length} credit notes`,
        columns: columns,
        data: data,
        orientation: 'landscape',
        filters: Object.keys(filters).length > 0 ? filters : null,
        summary: {
            'Total CNs': creditNotes.length,
            'Total Charges': PDFExport.formatCurrency(totalCharges),
            'Total Refund': PDFExport.formatCurrency(totalRefund),
            'GST Reversed': PDFExport.formatCurrency(totalRevGST)
        },
        filename: `Tripzar_CreditNotes_${PDFExport.getDateStr()}.pdf`
    });
}

// ============================================
// CREDIT NOTE PDF (Branded)
// ============================================
function downloadCreditNotePDF(id) {
    const cn = DB.getCreditNoteById(id);
    if (!cn) { showToast('Credit note not found!', 'error'); return; }
    generateCreditNotePDF(cn, DB.getSettings(), 'download');
}

function printCreditNotePDF(id) {
    const cn = DB.getCreditNoteById(id);
    if (!cn) { showToast('Credit note not found!', 'error'); return; }
    generateCreditNotePDF(cn, DB.getSettings(), 'print');
}

async function generateCreditNotePDF(cn, settings, action) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const PW = 210, ML = 10, MR = 10, CW = PW - ML - MR, RE = PW - MR;
        const box = (x, y, w, h) => doc.rect(x, y, w, h, 'S');

        let y = 8;

        // HEADER
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text('Credit Note', PW / 2, y, { align: 'center' });
        y += 8;

        // LOGO
        if (settings.logo_data) {
            try { doc.addImage(settings.logo_data, 'PNG', (PW - 28) / 2, y, 28, 28); y += 31; }
            catch (e) { y += 20; }
        } else { y += 20; }

        // COMPANY
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text(settings.company_name || 'TRIPZAR HOLIDAYS LLP', PW / 2, y, { align: 'center' });
        y += 5;

        const addr = buildCompanyAddress(settings);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        if (addr.line1) { wrapText(doc, addr.line1, CW - 10).forEach(l => { doc.text(l, PW/2, y, {align:'center'}); y += 3.5; }); }
        if (addr.line2) { doc.text(addr.line2, PW / 2, y, { align: 'center' }); y += 3.5; }
        if (addr.line3) { doc.text(addr.line3, PW / 2, y, { align: 'center' }); y += 3.5; }
        if (settings.llpin) { doc.text('LLPIN:   ' + settings.llpin, PW / 2, y, { align: 'center' }); y += 3.5; }
        let gstinPanText = 'GSTIN/UIN:   ' + (settings.gstin || '');
        if (settings.pan) gstinPanText += '     PAN:   ' + settings.pan;
        doc.text(gstinPanText, PW / 2, y, { align: 'center' }); y += 3.5;
        doc.text('UDYAM:   ' + (settings.udyam || ''), PW / 2, y, { align: 'center' }); y += 5;

        // CONTACT ROW
        const cH = 7, c3 = CW / 3;
        box(ML, y, c3, cH); box(ML + c3, y, c3, cH); box(ML + c3 * 2, y, c3, cH);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold'); doc.text('Contact:', ML + 3, y + 4.5);
        doc.setFont('helvetica', 'normal'); doc.text(fitText(doc, settings.phone || '', c3 - 25), ML + 22, y + 4.5);
        doc.setFont('helvetica', 'bold'); doc.text('Website:', ML + c3 + 3, y + 4.5);
        doc.setFont('helvetica', 'normal'); doc.text(fitText(doc, settings.website || '', c3 - 25), ML + c3 + 22, y + 4.5);
        doc.setFont('helvetica', 'bold'); doc.text('E-Mail:', ML + c3 * 2 + 3, y + 4.5);
        doc.setFont('helvetica', 'normal'); doc.text(fitText(doc, settings.email || '', c3 - 22), ML + c3 * 2 + 20, y + 4.5);
        y += cH;

        // CUSTOMER + CN DETAILS
        const bH = 34, iW = 75, bW = CW - iW;
        box(ML, y, bW, bH); box(ML + bW, y, iW, bH);

        let by = y + 3.5;
        doc.setFontSize(8.5); doc.setFont('helvetica', 'bold');
        doc.text('Customer (Bill to)', ML + 2, by); by += 4;
        doc.setFontSize(10);
        doc.text(fitText(doc, toProperCase(cn.customer_name || ''), bW - 4), ML + 2, by); by += 4.5;
        doc.setFontSize(8); doc.setFont('helvetica', 'normal');
        if (cn.customer_gst) {
            doc.setFont('helvetica', 'bold');
            doc.text('GSTIN/UIN:  ' + cn.customer_gst.toUpperCase(), ML + 2, by);
            doc.setFont('helvetica', 'normal'); by += 3.5;
        }
        if (cn.customer_phone) { doc.text('Phone: ' + cn.customer_phone, ML + 2, by); by += 3.5; }
        if (cn.customer_email) { doc.text(fitText(doc, 'Email: ' + cn.customer_email, bW - 4), ML + 2, by); by += 3.5; }

        let iy = y + 3.5;
        const ix = ML + bW + 3;
        doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
        doc.text('CN No.:', ix, iy);
        doc.setFont('helvetica', 'bold'); doc.text(fitText(doc, cn.cn_number || '', iW - 28), ix + 22, iy); iy += 4.5;
        doc.setFont('helvetica', 'normal'); doc.text('Dated:', ix, iy);
        doc.setFont('helvetica', 'bold'); doc.text(formatDate(cn.cn_date), ix + 22, iy); iy += 4.5;
        doc.setFont('helvetica', 'normal'); doc.text('Ref Invoice:', ix, iy); iy += 4;
        doc.setFont('helvetica', 'bold'); doc.text(fitText(doc, cn.invoice_number || '-', iW - 4), ix, iy); iy += 4.5;
        doc.setFont('helvetica', 'normal'); doc.text('Inv. Date:', ix, iy);
        doc.setFont('helvetica', 'bold'); doc.text(formatDate(cn.invoice_date), ix + 22, iy);
        y += bH;

        // REASON STRIP
        const rH = 8;
        box(ML, y, CW, rH);
        doc.setFontSize(8.5); doc.setFont('helvetica', 'bold');
        doc.text('Reason:', ML + 2, y + 5);
        doc.setFont('helvetica', 'normal');
        doc.text(fitText(doc, cn.reason || '-', CW - 25), ML + 20, y + 5);
        y += rH;

        // AMOUNT TABLE
        const slW = 12, partW = 110;
        const amtW = CW - slW - partW;
        const xSl = ML, xPart = xSl + slW, xAmt = xPart + partW;

        const hH = 9;
        box(xSl, y, slW, hH); box(xPart, y, partW, hH); box(xAmt, y, amtW, hH);
        doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
        doc.text('Sl', xSl + slW / 2, y + 3.5, { align: 'center' });
        doc.text('No.', xSl + slW / 2, y + 7, { align: 'center' });
        doc.text('Particulars', xPart + partW / 2, y + 5.5, { align: 'center' });
        doc.text('Amount', xAmt + amtW / 2, y + 5.5, { align: 'center' });
        y += hH;

        const itemsStart = y;
        doc.setFontSize(9);
        let iy2 = y + 5;

        const rows = [
            { label: 'Original Invoice Amount (' + (cn.invoice_number || '') + ')', amount: cn.original_amount || 0, bold: false },
            { label: 'Less: Cancellation Charges', amount: -(cn.cancellation_charges || 0), bold: false }
        ];

        rows.forEach((r, idx) => {
            doc.setFont('helvetica', 'normal');
            doc.text(String(idx + 1), xSl + slW / 2, iy2, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.text(fitText(doc, r.label, partW - 4), xPart + 2, iy2);
            doc.text((r.amount < 0 ? '- ' : '') + formatNum(Math.abs(r.amount)), RE - 2, iy2, { align: 'right' });
            iy2 += 7;
        });

        if (cn.notes) {
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(7.5);
            doc.setTextColor(100);
            const wrappedNotes = wrapText(doc, cn.notes, partW - 4);
            wrappedNotes.slice(0, 2).forEach(l => { doc.text(l, xPart + 2, iy2); iy2 += 3.5; });
            doc.setTextColor(0);
            doc.setFontSize(9);
        }

        y = Math.max(iy2, itemsStart + 60);
        const itemsH = y - itemsStart;
        box(xSl, itemsStart, slW, itemsH); box(xPart, itemsStart, partW, itemsH); box(xAmt, itemsStart, amtW, itemsH);

        // TOTAL ROW
        const tH = 7;
        box(xSl, y, slW, tH); box(xPart, y, partW, tH); box(xAmt, y, amtW, tH);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
        doc.text('Refund Amount', xPart + partW - 2, y + 5, { align: 'right' });
        doc.text('Rs.' + formatNum(cn.refund_amount || 0), RE - 2, y + 5, { align: 'right' });
        y += tH;

        // GST BREAKDOWN (exact reversal from original invoice)
        if ((cn.rev_gst || 0) > 0) {
            const gH = 18;
            box(ML, y, CW, gH);
            doc.setFontSize(8.5); doc.setFont('helvetica', 'bold');
            doc.text('GST Reversal (from Original Invoice)', ML + 2, y + 4);
            doc.setFontSize(8); doc.setFont('helvetica', 'normal');
            doc.text('CGST:', ML + 2, y + 9);
            doc.text(formatNum(cn.rev_cgst || 0), RE - 2, y + 9, { align: 'right' });
            doc.text('SGST:', ML + 2, y + 13);
            doc.text(formatNum(cn.rev_sgst || 0), RE - 2, y + 13, { align: 'right' });
            if ((cn.rev_igst || 0) > 0) {
                doc.text('IGST:', ML + 2, y + 17);
                doc.text(formatNum(cn.rev_igst || 0), RE - 2, y + 17, { align: 'right' });
            }
            y += gH;
        }

        // AMOUNT IN WORDS
        const wH = 7;
        box(ML, y, CW, wH);
        doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
        doc.text('Amount Chargeable (in words):', ML + 2, y + 4.5);
        doc.setFont('helvetica', 'bold');
        doc.text(fitText(doc, numberToWords(cn.refund_amount || 0), CW - 65), ML + 55, y + 4.5);
        doc.setFontSize(7.5); doc.setFont('helvetica', 'italic');
        doc.text('E. & O.E', RE - 2, y + 4.5, { align: 'right' });
        y += wH;

        // BANK DETAILS
        const bankH = 26, halfW = CW / 2;
        box(ML, y, halfW, bankH); box(ML + halfW, y, halfW, bankH);
        doc.setFontSize(8.5); doc.setFont('helvetica', 'bold');
        doc.text('Notes:', ML + 2, y + 4);
        doc.setFont('helvetica', 'normal');
        if (cn.notes) {
            const notesWrap = wrapText(doc, cn.notes, halfW - 5);
            doc.text(notesWrap.slice(0, 3), ML + 2, y + 8.5);
        }

        const bx = ML + halfW + 3, bankW = halfW - 6;
        doc.setFont('helvetica', 'bold');
        doc.text("Company's Bank Details", bx, y + 4);
        doc.setFontSize(8);
        let yb = y + 8.5;
        doc.setFont('helvetica', 'normal'); doc.text("A/c Holder's Name:", bx, yb);
        doc.setFont('helvetica', 'bold'); doc.text(fitText(doc, settings.bank_account_name || '', bankW - 32), bx + 32, yb); yb += 4;
        doc.setFont('helvetica', 'normal'); doc.text("Bank Name:", bx, yb);
        doc.setFont('helvetica', 'bold'); doc.text(fitText(doc, settings.bank_name || '', bankW - 32), bx + 32, yb); yb += 4;
        doc.setFont('helvetica', 'normal'); doc.text("A/c No.:", bx, yb);
        doc.setFont('helvetica', 'bold'); doc.text(fitText(doc, settings.bank_account_no || '', bankW - 32), bx + 32, yb); yb += 4;
        doc.setFont('helvetica', 'normal'); doc.text("Branch & IFS:", bx, yb);
        doc.setFont('helvetica', 'bold'); doc.text(fitText(doc, (settings.bank_branch || '') + ' & ' + (settings.bank_ifsc || ''), bankW - 32), bx + 32, yb);
        y += bankH;

        // DECLARATION
        const declH = 18;
        box(ML, y, CW, declH);
        doc.setFontSize(8.5); doc.setFont('helvetica', 'bold');
        doc.text('Declaration', ML + 2, y + 4);
        doc.setFontSize(7.5); doc.setFont('helvetica', 'normal');
        const declWrapped = wrapText(doc, settings.declaration || '', CW - 55);
        doc.text(declWrapped.slice(0, 3), ML + 2, y + 8);
        doc.setFontSize(9); doc.setFont('helvetica', 'bold');
        doc.text(fitText(doc, 'for ' + (settings.company_name || 'TRIPZAR HOLIDAYS LLP'), 50), RE - 2, y + declH - 3, { align: 'right' });
        y += declH;

        // SIGNATURES
        const sigH = 15;
        box(ML, y, CW, sigH);
        doc.setFontSize(8.5); doc.setFont('helvetica', 'bold');
        doc.text("Customer's Seal and Signature", ML + 2, y + sigH - 2);
        doc.text('Authorised Signatory', RE - 2, y + sigH - 2, { align: 'right' });
        y += sigH;

        // FOOTER
        const footH = 6;
        box(ML, y, CW, footH);
        doc.setFontSize(8); doc.setFont('helvetica', 'italic');
        doc.text('This is a Computer Generated Credit Note', PW / 2, y + 4, { align: 'center' });

        // OUTPUT
        const cleanName = (cn.customer_name || 'CreditNote').replace(/[^a-zA-Z0-9 ]/g, '').replace(/\s+/g, '_');
        const cleanCnNo = (cn.cn_number || 'CN').replace(/\//g, '_');
        const fn = cleanName + '_' + cleanCnNo + '.pdf';

        if (action === 'print') {
            const blob = doc.output('blob');
            const url = URL.createObjectURL(blob);
            const win = window.open(url, '_blank');
            if (win) win.addEventListener('load', function() { setTimeout(function() { win.print(); }, 500); });
            showToast('Print dialog opening...', 'info');
            return blob;
        } else if (action === 'blob') {
            return doc.output('blob');
        } else {
            doc.save(fn);
            showToast('📥 PDF Downloaded!', 'success');
            return doc.output('blob');
        }
    } catch (error) {
        console.error('CN PDF Error:', error);
        showToast('❌ PDF Error: ' + error.message, 'error');
        throw error;
    }
}
