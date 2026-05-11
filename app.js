// App state
let notes = JSON.parse(localStorage.getItem('tna_notes_v1') || '[]');
let audit = JSON.parse(localStorage.getItem('tna_audit_v1') || '[]');
let users = JSON.parse(localStorage.getItem('tna_users_v1') || '[]');
let profile = JSON.parse(localStorage.getItem('tna_profile_v1') || 'null');
let editingNoteId = null;
let editingUserId = null;

// DOM elements
const els = {};
['notesGrid','noteCount','modalBackdrop','createNoteBtn','saveNote','cancelNote',
 'searchInput','statusFilter','priorityFilter','categoryFilter','showing','auditLog',
 'exportCsvBtn','printSummaryBtn','clearLog','clearAllBtn',
 'authorFilter','dateFrom','dateTo',
 'noteCategory','notePriority','notePatientRef','noteMessage','noteDueDate','noteLocation','noteEscalate','modalTitle',
 'dashboard','showDashboard','statActive','statEscalated','statOverdue','statCompleted','statTeam','currentTime',
 'tipsToggle','tipsContent',
 'createUserBtn','editUserBtn','deleteUserBtn','viewTeamBtn','userSwitch','userDisplay','userDisplayName','userDisplayRole',
 'userModalBackdrop','userModalTitle','userFullName','userRoleSelect','userBranchSelect','userGphcInput','userEmployeeId','userNotes','saveUserBtn','cancelUserBtn',
 'teamModalBackdrop','closeTeam','teamList'
].forEach(id => els[id] = document.getElementById(id));

// Utilities
const uid = pref => pref + Math.random().toString(36).slice(2,9);
const nowISO = () => new Date().toISOString();
const escapeHtml = s => s ? s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') : '';

// Initialize
function init() {
    try {
        normalizeNotes();
        bindEvents();
        loadProfileDisplay();
        renderNotes();
        renderAudit();
        updateDashboard();
        setupTimeDisplay();
        setupKeyboardShortcuts();
        // Load dashboard visibility state
        let showDash = localStorage.getItem('tna_showDashboard');
        if (showDash === null) {
            showDash = 'false';
            localStorage.setItem('tna_showDashboard', 'false');
        }
        if (els.showDashboard) els.showDashboard.checked = showDash === 'true';
        if (els.dashboard) els.dashboard.style.display = showDash === 'true' ? 'grid' : 'none';
        console.log('✅ Application initialized successfully');
    } catch (error) {
        console.error('❌ Initialization error:', error);
        alert('App initialization error. Check console.');
    }
}

// Event binding
function bindEvents() {
    const bind = (el, event, callback) => {
        try {
            if (el) el.addEventListener(event, callback);
        } catch (e) {
            console.warn(`Failed to bind ${event}:`, e.message);
        }
    };

    bind(els.createNoteBtn, 'click', () => openModal());
    bind(els.cancelNote, 'click', closeModal);
    bind(els.saveNote, 'click', saveNote);
    bind(els.searchInput, 'input', renderNotes);
    bind(els.statusFilter, 'change', renderNotes);
    bind(els.priorityFilter, 'change', renderNotes);
    bind(els.categoryFilter, 'change', renderNotes);
    bind(els.authorFilter, 'change', renderNotes);
    bind(els.dateFrom, 'change', renderNotes);
    bind(els.dateTo, 'change', renderNotes);
    // Exports / imports
    bind(els.exportCsvBtn, 'click', exportCSV);
    bind(els.printSummaryBtn, 'click', printSummary);
    // Logs and notes
    bind(els.clearLog, 'click', clearAudit);
    bind(els.clearAllBtn, 'click', clearAllNotes);
    // User management - clear and explicit buttons
    bind(els.createUserBtn, 'click', () => openUserModal('create'));
    bind(els.editUserBtn, 'click', () => openUserModal('edit'));
    bind(els.deleteUserBtn, 'click', deleteCurrentUser);
    bind(els.viewTeamBtn, 'click', openTeamModal);
    bind(els.userSwitch, 'change', (e) => {
        if (e.target.value) switchToUser(e.target.value);
    });
    bind(els.saveUserBtn, 'click', saveUser);
    bind(els.cancelUserBtn, 'click', closeUserModal);
    bind(els.userModalBackdrop, 'click', (e) => {
        if (e.target === els.userModalBackdrop) closeUserModal();
    });
    bind(els.closeTeam, 'click', closeTeamModal);
    bind(els.teamModalBackdrop, 'click', (e) => {
        if (e.target === els.teamModalBackdrop) closeTeamModal();
    });
    // Dashboard toggle
    bind(els.showDashboard, 'change', e => {
        if (els.dashboard) els.dashboard.style.display = e.target.checked ? 'grid' : 'none';
        localStorage.setItem('tna_showDashboard', e.target.checked);
    });
    // Tips toggle
    bind(els.tipsToggle, 'click', () => {
        if (els.tipsContent) {
            const isHidden = els.tipsContent.style.display === 'none';
            els.tipsContent.style.display = isHidden ? 'block' : 'none';
        }
    });
    // Close modals on backdrop click
    bind(els.modalBackdrop, 'click', e => {
        if (e.target === els.modalBackdrop) closeModal();
    });
    
    // Ctrl+Enter to save note
    bind(els.noteMessage, 'keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            saveNote();
        }
    });
    
    console.log('✅ Event listeners bound successfully');
}

// Modal functions
function openModal(note = null) {
    if (!els.modalBackdrop) return;
    els.modalBackdrop.style.display = 'flex';
    if (note) {
        if (els.modalTitle) els.modalTitle.textContent = 'Edit Note';
        if (els.noteCategory) els.noteCategory.value = note.category || 'Other';
        if (els.notePriority) els.notePriority.value = note.priority || 'low';
        if (els.notePatientRef) els.notePatientRef.value = note.patientRef || '';
        if (els.noteMessage) els.noteMessage.value = note.message || '';
        if (els.noteDueDate) els.noteDueDate.value = note.dueDate ? note.dueDate.slice(0,10) : '';
        if (els.noteLocation) els.noteLocation.value = note.location || '';
        if (els.noteEscalate) els.noteEscalate.checked = !!note.escalated;
        editingNoteId = note.id;
    } else {
        if (els.modalTitle) els.modalTitle.textContent = 'Create Note';
        if (els.noteCategory) els.noteCategory.value = 'Prescription Follow-up';
        if (els.notePriority) els.notePriority.value = 'medium';
        if (els.notePatientRef) els.notePatientRef.value = '';
        if (els.noteMessage) els.noteMessage.value = '';
        if (els.noteDueDate) els.noteDueDate.value = '';
        if (els.noteLocation) els.noteLocation.value = '';
        if (els.noteEscalate) els.noteEscalate.checked = false;
        editingNoteId = null;
    }
}

function closeModal() {
    if (els.modalBackdrop) els.modalBackdrop.style.display = 'none';
    editingNoteId = null;
}

// Notes CRUD
function saveNote() {
    try {
        if (!els.noteMessage) { alert('Form element missing'); return; }
        const msg = (els.noteMessage.value || '').trim();
        if (!msg) { alert('Message is required'); return; }
        
        const noteData = {
            id: editingNoteId || uid('N'),
            author: (profile && profile.name) ? profile.name : 'Guest',
            authorRole: (profile && profile.role) ? profile.role : 'guest',
            gphc: (profile && profile.gphc) ? profile.gphc : '',
            category: els.noteCategory ? els.noteCategory.value : 'Other',
            priority: els.notePriority ? els.notePriority.value : 'medium',
            dueDate: els.noteDueDate ? els.noteDueDate.value || null : null,
            location: els.noteLocation ? els.noteLocation.value.trim() : '',
            escalated: els.noteEscalate ? !!els.noteEscalate.checked : false,
            patientRef: els.notePatientRef ? els.notePatientRef.value.trim() : '',
            message: msg,
            status: els.noteEscalate && els.noteEscalate.checked ? 'escalated' : 'active',
            createdAt: editingNoteId ? (notes.find(n => n.id === editingNoteId) || {}).createdAt || nowISO() : nowISO(),
            updatedAt: nowISO(),
            acks: []
        };
        
        if (editingNoteId) {
            notes = notes.map(n => n.id === editingNoteId ? {...n, ...noteData} : n);
            pushAudit('Edited note ' + editingNoteId);
        } else {
            notes.unshift(noteData);
            pushAudit('Created note ' + noteData.id);
        }
        
        persistNotes();
        closeModal();
        // Reset filters to 'all' so the new note is visible
        if (els.statusFilter) els.statusFilter.value = 'all';
        if (els.priorityFilter) els.priorityFilter.value = 'all';
        if (els.categoryFilter) els.categoryFilter.value = 'all';
        if (els.authorFilter) els.authorFilter.value = 'all';
        renderNotes();
        updateDashboard();
    } catch (error) {
        console.error('Error saving note:', error);
        alert('Error saving note: ' + error.message);
    }
}

function persistNotes() {
    localStorage.setItem('tna_notes_v1', JSON.stringify(notes));
}

function renderNotes() {
    const q = (els.searchInput && els.searchInput.value || '').toLowerCase();
    const status = els.statusFilter ? els.statusFilter.value : 'all';
    const pri = els.priorityFilter ? els.priorityFilter.value : 'all';
    const cat = els.categoryFilter ? els.categoryFilter.value : 'all';
    const author = els.authorFilter ? els.authorFilter.value : 'all';
    const from = els.dateFrom ? els.dateFrom.value : '';
    const to = els.dateTo ? els.dateTo.value : '';
    // populate author filter
    if (els.authorFilter) {
        const cur = els.authorFilter.value || 'all';
        const authors = Array.from(new Set(notes.map(n=>n.author || 'Guest'))).sort();
        els.authorFilter.innerHTML = '<option value="all">All</option>' + authors.map(a=>`<option${a===cur? ' selected':''} value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
    }
    
    let filtered = notes.filter(n => {
        if (status !== 'all' && n.status !== status) return false;
        if (pri !== 'all' && n.priority !== pri) return false;
        if (cat !== 'all' && n.category !== cat) return false;
        if (author !== 'all' && (n.author || 'Guest') !== author) return false;
        if (from) {
            if (!n.createdAt || new Date(n.createdAt) < new Date(from + 'T00:00:00')) return false;
        }
        if (to) {
            if (!n.createdAt || new Date(n.createdAt) > new Date(to + 'T23:59:59')) return false;
        }
        if (q) {
            return (n.message || '').toLowerCase().includes(q) || 
                   (n.patientRef || '').toLowerCase().includes(q) || 
                   (n.author || '').toLowerCase().includes(q);
        }
        return true;
    });
    
    if (els.notesGrid) {
        els.notesGrid.innerHTML = '';
        if (filtered.length === 0) {
            els.notesGrid.innerHTML = '<div class="small">You\'re all up to date!</div>';
        } else {
            filtered.forEach(note => {
                try {
                    renderNoteCard(note);
                } catch (e) {
                    console.error('Error rendering note:', e);
                }
            });
        }
    }
    
    if (els.noteCount) els.noteCount.textContent = notes.length;
    if (els.showing) els.showing.textContent = filtered.length === notes.length ? 'all' : filtered.length + ' shown';
    updateDashboard();
}

function onNoteAction(ev) {
    const id = ev.currentTarget.dataset.id;
    const action = ev.currentTarget.dataset.action;
    const note = notes.find(n => n.id === id);
    if (!note) return;
    
    if (action === 'ack') {
        doAck(note);
    } else if (action === 'edit') {
        openModal(note);
    } else if (action === 'start') {
        note.status = 'in-progress'; note.updatedAt = nowISO(); notes = notes.map(n => n.id === note.id ? note : n);
        persistNotes(); pushAudit('Started note ' + note.id + ' by ' + (profile.name||'Guest')); renderNotes(); updateDashboard();
    } else if (action === 'escalate') {
        note.escalated = true; note.status = 'escalated'; note.updatedAt = nowISO(); notes = notes.map(n => n.id === note.id ? note : n);
        persistNotes(); pushAudit('Escalated note ' + note.id); renderNotes(); updateDashboard();
    } else if (action === 'del' && confirm('Delete note?')) {
        notes = notes.filter(n => n.id !== id);
        persistNotes();
        pushAudit('Deleted note ' + id);
        renderNotes();
        updateDashboard();
    }
}

function doAck(note) {
    const who = (profile && profile.name) ? profile.name : 'Guest';
    const role = (profile && profile.role) ? profile.role : 'guest';
    note.acks = note.acks || [];
    note.acks.push({ id: uid('A'), user: who, role: role, at: nowISO() });
    note.status = 'completed';
    note.updatedAt = nowISO();
    notes = notes.map(n => n.id === note.id ? note : n);
    persistNotes();
    pushAudit('Acknowledged note ' + note.id + ' by ' + who);
    renderNotes();
    updateDashboard();
}

function exportCSV() {
    const rows = [['ID','Category','Priority','Status','Author','GPhC','Created','Due Date','Location','Patient Ref','Message','Escalated','Acks Count'].join(',')];
    notes.forEach(n => rows.push([
        n.id,
        n.category,
        n.priority,
        n.status,
        n.author,
        n.gphc,
        n.createdAt,
        n.dueDate||'',
        n.location||'',
        ('"'+(n.patientRef||'')+'"'),
        ('"'+(n.message||'')+'"'),
        n.escalated? '✓':'',
        (n.acks || []).length
    ].join(',')));
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'phs-notes-' + new Date().toISOString().slice(0,10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    pushAudit('Exported notes to CSV');
}

function printSummary() {
    const popup = window.open('', '_blank');
    const overdue = notes.filter(n => n.dueDate && new Date(n.dueDate) < new Date() && n.status !== 'completed');
    const escalated = notes.filter(n => n.escalated);
    const active = notes.filter(n => n.status === 'active');
    
    const html = `
    <html>
    <head>
        <title>Pharmacy Handover Summary - ${new Date().toLocaleString()}</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                padding: 24px;
                color: #333;
                background: #f5f5f5;
            }
            .header {
                background: linear-gradient(135deg, #005eb8, #004b9b);
                color: white;
                padding: 20px;
                border-radius: 8px;
                margin-bottom: 20px;
            }
            .header h1 { margin: 0; font-size: 28px; }
            .header p { margin: 8px 0 0 0; opacity: 0.9; }
            .stats {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 16px;
                margin-bottom: 24px;
            }
            .stat {
                background: white;
                padding: 16px;
                border-radius: 8px;
                border-left: 4px solid #005eb8;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            .stat-label { font-size: 12px; color: #666; text-transform: uppercase; }
            .stat-number { font-size: 28px; font-weight: bold; color: #005eb8; }
            .section {
                background: white;
                padding: 16px;
                margin-bottom: 16px;
                border-radius: 8px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            .section h2 {
                margin: 0 0 12px 0;
                font-size: 18px;
                border-bottom: 2px solid #005eb8;
                padding-bottom: 8px;
            }
            .note {
                padding: 12px;
                margin-bottom: 8px;
                border-left: 4px solid #ccc;
                background: #f9f9f9;
                border-radius: 4px;
            }
            .note.high { border-left-color: #c8102e; }
            .note.med { border-left-color: #0096d6; }
            .note.low { border-left-color: #2b7aee; }
            .note.escalated { border-left-color: #9f1239; background: #fff0f6; }
            .note-message { font-weight: 600; margin-bottom: 6px; }
            .note-meta { font-size: 12px; color: #666; }
            .footer { margin-top: 24px; font-size: 12px; color: #666; text-align: center; border-top: 1px solid #eee; padding-top: 16px; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>💊 Pharmacy Handover Summary</h1>
            <p>Generated: ${new Date().toLocaleString()}</p>
            <p>Branch: ${escapeHtml((profile && profile.branch) || 'Not specified')} | By: ${escapeHtml((profile && profile.name) || 'Guest')} (${escapeHtml((profile && profile.role) || 'Guest')})</p>
        </div>
        
        <div class="stats">
            <div class="stat">
                <div class="stat-label">Total Notes</div>
                <div class="stat-number">${notes.length}</div>
            </div>
            <div class="stat">
                <div class="stat-label">Active</div>
                <div class="stat-number">${active.length}</div>
            </div>
            <div class="stat">
                <div class="stat-label">🚨 Escalated</div>
                <div class="stat-number">${escalated.length}</div>
            </div>
            <div class="stat">
                <div class="stat-label">🔴 Overdue</div>
                <div class="stat-number">${overdue.length}</div>
            </div>
        </div>
        
        ${escalated.length > 0 ? `
        <div class="section">
            <h2>🚨 Escalated / Clinical Alerts (${escalated.length})</h2>
            ${escalated.map(n => `
                <div class="note escalated">
                    <div class="note-message">📛 ${escapeHtml(n.category)} - ${escapeHtml(n.priority).toUpperCase()}</div>
                    <div>${escapeHtml(n.message)}</div>
                    <div class="note-meta">By ${escapeHtml(n.author)} · ${new Date(n.createdAt).toLocaleString()}</div>
                </div>
            `).join('')}
        </div>
        ` : ''}
        
        ${overdue.length > 0 ? `
        <div class="section">
            <h2>🔴 Overdue Notes (${overdue.length})</h2>
            ${overdue.map(n => `
                <div class="note">
                    <div class="note-message">📛 ${escapeHtml(n.category)} - ${escapeHtml(n.priority).toUpperCase()}</div>
                    <div>${escapeHtml(n.message)}</div>
                    <div class="note-meta">Due: ${escapeHtml(n.dueDate)} | By ${escapeHtml(n.author)}</div>
                </div>
            `).join('')}
        </div>
        ` : ''}
        
        ${active.length > 0 ? `
        <div class="section">
            <h2>● Active Notes (${active.length})</h2>
            ${active.slice(0, 20).map(n => `
                <div class="note ${n.priority}">
                    <div class="note-message">📌 ${escapeHtml(n.category)}</div>
                    <div>${escapeHtml(n.message)}</div>
                    <div class="note-meta">${new Date(n.createdAt).toLocaleString()}</div>
                </div>
            `).join('')}
            ${active.length > 20 ? `<p style="color:#999;">... and ${active.length - 20} more</p>` : ''}
        </div>
        ` : ''}
        
        <div class="footer">
            <p>This is a confidential pharmacy handover document. Please handle appropriately.</p>
            <p>Printed from Pharmacy Handover System v2.0</p>
        </div>
    </body>
    </html>
    `;
    popup.document.write(html);
    popup.document.close();
    popup.print();
}

function normalizeNotes(){
    let changed=false;
    notes = notes.map(n=>{
        if (!n.id) n.id = uid('N');
        if (!n.status) n.status = 'active';
        if (typeof n.escalated === 'undefined') n.escalated = false;
        return n;
    });
    if (changed) persistNotes();
}

// Audit functions
function pushAudit(text) {
    const entry = { id: uid('L'), text, at: nowISO(), by: (profile && profile.name) || 'Guest' };
    audit.unshift(entry);
    localStorage.setItem('tna_audit_v1', JSON.stringify(audit));
    renderAudit();
}

function renderAudit() {
    if (audit.length === 0) {
        els.auditLog.innerHTML = '<div class="small">No log entries</div>';
        return;
    }
    
    const getAuditIcon = (text) => {
        if (text.includes('Created')) return '✨';
        if (text.includes('Edited')) return '✏️';
        if (text.includes('Acknowledged')) return '✅';
        if (text.includes('Started')) return '▶️';
        if (text.includes('Escalated')) return '🚨';
        if (text.includes('Deleted')) return '🗑️';
        if (text.includes('Cleared')) return '🧹';
        if (text.includes('Removed')) return '👤';
        if (text.includes('Profile')) return '👨‍💼';
        if (text.includes('Imported')) return '📥';
        if (text.includes('Exported')) return '📤';
        return '📋';
    };
    
    els.auditLog.innerHTML = audit.map(a => `
        <div style="margin-bottom:8px;padding:8px;background:rgba(0,94,184,0.03);border-radius:6px;border-left:3px solid var(--primary);">
            <strong>${getAuditIcon(a.text)} ${escapeHtml(a.text)}</strong>
            <div class="small">${new Date(a.at).toLocaleString()} · ${escapeHtml(a.by)}</div>
        </div>
    `).join('');
}

function clearAudit() {
    if (confirm('Clear audit log?')) {
        audit = [];
        localStorage.removeItem('tna_audit_v1');
        renderAudit();
        pushAudit('Cleared audit log');
    }
}

function clearAllNotes() {
    if (confirm('Clear ALL notes? This cannot be undone.')) {
        notes = [];
        persistNotes();
        pushAudit('Cleared all notes');
        renderNotes();
        updateDashboard();
    }
}

// ===== NEW FUNCTIONS FOR ENHANCEMENTS =====

// Dashboard functions
function updateDashboard() {
    const active = notes.filter(n => n.status === 'active').length;
    const escalated = notes.filter(n => n.escalated).length;
    const completed = notes.filter(n => n.status === 'completed').length;
    const overdue = notes.filter(n => n.dueDate && new Date(n.dueDate) < new Date()).length;
    
    if (els.statActive) els.statActive.textContent = active;
    if (els.statEscalated) els.statEscalated.textContent = escalated;
    if (els.statCompleted) els.statCompleted.textContent = completed;
    if (els.statOverdue) els.statOverdue.textContent = overdue;
    if (els.statTeam) els.statTeam.textContent = users.length;
}

// Time display function
function setupTimeDisplay() {
    if (!els.currentTime) return;
    function updateTime() {
        const now = new Date();
        els.currentTime.textContent = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    }
    updateTime();
    setInterval(updateTime, 1000);
}

// Keyboard shortcuts
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', e => {
        // Ctrl/Cmd + N = new note
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            openModal();
        }
        // Ctrl/Cmd + S = save (works in modal)
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            if (els.modalBackdrop.style.display === 'flex') {
                saveNote();
            }
        }
        // Esc = close modal
        if (e.key === 'Escape') {
            if (els.modalBackdrop && els.modalBackdrop.style.display === 'flex') closeModal();
        }
        // Ctrl/Cmd + F = focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
            e.preventDefault();
            if (els.searchInput) els.searchInput.focus();
            if (els.searchInput) els.searchInput.select();
        }
    });
}

// Enhanced renderNoteCard with overdue indicators
function renderNoteCard(note) {
    const div = document.createElement('div');
    div.className = 'note';
    const prioClass = note.priority === 'low' ? 'low' : note.priority === 'medium' ? 'med' : 'high';
    
    // Check if overdue
    const isOverdue = note.dueDate && new Date(note.dueDate) < new Date() && note.status !== 'completed';
    if (isOverdue) {
        div.classList.add('overdue');
    }
    
    // Add category-specific class
    const categoryClass = note.category.replace(/\s+/g, '-');
    div.classList.add(`note-category-${categoryClass}`);
    
    const dueDate = note.dueDate ? new Date(note.dueDate) : null;
    const daysUntilDue = dueDate ? Math.ceil((dueDate - new Date()) / (1000 * 60 * 60 * 24)) : null;
    let dueDisplay = '';
    if (note.dueDate) {
        if (isOverdue) {
            dueDisplay = ` · 🔴 Overdue ${Math.abs(daysUntilDue)} days`;
        } else if (daysUntilDue === 0) {
            dueDisplay = ' · 🟡 Due today';
        } else if (daysUntilDue === 1) {
            dueDisplay = ' · 🟡 Due tomorrow';
        } else if (daysUntilDue && daysUntilDue > 0) {
            dueDisplay = ` · 🟢 Due in ${daysUntilDue} days`;
        }
    }
    
    const ackCount = (note.acks || []).length;
    
    div.innerHTML = `
        <div class="meta">
            <div style="font-weight:600">${escapeHtml(note.category)}</div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <div class="badge ${prioClass}">${note.priority}</div>
              ${note.escalated ? '<div class="badge escalated">🚨 Escalated</div>' : ''}
              ${ackCount > 0 ? `<div class="badge" style="background:#dcfce7;color:#166534;border:1px solid #86efac;">✅</div>` : ''}
            </div>
        </div>
        <p>${escapeHtml(note.message)}</p>
        <div class="small">By ${escapeHtml(note.author)} ${note.gphc ? '🔐 (' + escapeHtml(note.gphc) + ')' : ''} · ${new Date(note.createdAt).toLocaleString()}${dueDisplay}${note.location ? ' · 📍 ' + escapeHtml(note.location) : ''}${escapeHtml(note.patientRef ? ' · Patient: ' + note.patientRef : '')}</div>
        <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <div class="controls small">
                <button data-action="start" data-id="${note.id}" class="btn ghost">▶️ Start</button>
                <button data-action="ack" data-id="${note.id}" class="btn ghost">✅ Ack</button>
                <button data-action="edit" data-id="${note.id}" class="btn ghost">✏️ Edit</button>
                <button data-action="escalate" data-id="${note.id}" class="btn ghost">⬆️ Escalate</button>
                ${['pharmacist','manager'].includes((profile.role||'').toLowerCase()) ? '<button data-action="del" data-id="' + note.id + '" class="btn ghost">🗑️ Delete</button>' : ''}
            </div>
            <div style="text-align:right;font-size:12px;color:var(--muted)">
                ${note.status === 'completed' ? '<div style="color:var(--success)">✓ Completed</div>' : note.status === 'in-progress' ? '<div style="color:var(--primary)">⏳ In progress</div>' : note.status === 'escalated' ? '<div style="color:var(--danger)">🚨 Escalated</div>' : '<div class="small">● Active</div>'}
            </div>
        </div>
    `;
    
    els.notesGrid.appendChild(div);
    div.querySelectorAll('button').forEach(b => b.addEventListener('click', onNoteAction));
}

// =====  USER MANAGEMENT - SIMPLIFIED AND CLEAR =====

function renderUserDisplay() {
    if (profile && profile.name) {
        if (els.userDisplayName) els.userDisplayName.textContent = profile.name;
        if (els.userDisplayRole) els.userDisplayRole.textContent = `Role: ${profile.role || 'Guest'}`;
    } else {
        if (els.userDisplayName) els.userDisplayName.textContent = 'Guest';
        if (els.userDisplayRole) els.userDisplayRole.textContent = 'Role: Guest';
    }
}

function loadUserSwitchDropdown() {
    if (!els.userSwitch) return;
    els.userSwitch.innerHTML = '<option value="">Switch User...</option>';
    users.forEach(user => {
        const opt = document.createElement('option');
        opt.value = user.id;
        opt.textContent = `${user.name} (${user.role})`;
        els.userSwitch.appendChild(opt);
    });
}

function switchToUser(userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    
    profile = {...user};
    localStorage.setItem('tna_profile_v1', JSON.stringify(profile));
    renderUserDisplay();
    loadUserSwitchDropdown();
    pushAudit(`Switched to: ${user.name}`);
    renderNotes();
    updateDashboard();
}

function openUserModal(mode) {
    if (!els.userModalBackdrop) return;
    
    // Clear previous state
    els.userFullName.value = '';
    els.userRoleSelect.value = 'guest';
    els.userBranchSelect.value = '';
    els.userGphcInput.value = '';
    els.userEmployeeId.value = '';
    els.userNotes.value = '';
    
    if (mode === 'create') {
        els.userModalTitle.textContent = '➕ Create New User';
        editingUserId = null;
    } else if (mode === 'edit') {
        els.userModalTitle.textContent = '✏️ Edit Current User';
        if (profile && profile.id) {
            els.userFullName.value = profile.name || '';
            els.userRoleSelect.value = profile.role || 'guest';
            els.userBranchSelect.value = profile.branch || '';
            els.userGphcInput.value = profile.gphc || '';
            els.userEmployeeId.value = profile.employeeId || '';
            els.userNotes.value = profile.notes || '';
            editingUserId = profile.id;
        } else {
            alert('No user selected to edit');
            return;
        }
    }
    
    els.userModalBackdrop.style.display = 'flex';
    els.userFullName.focus();
}

function closeUserModal() {
    if (els.userModalBackdrop) els.userModalBackdrop.style.display = 'none';
    editingUserId = null;
}

function saveUser() {
    const name = els.userFullName.value.trim();
    if (!name) {
        alert('User name is required');
        return;
    }
    
    const userData = {
        id: editingUserId || uid('user_'),
        name: name,
        role: els.userRoleSelect.value || 'guest',
        branch: els.userBranchSelect.value.trim(),
        gphc: els.userGphcInput.value.trim(),
        employeeId: els.userEmployeeId.value.trim(),
        notes: els.userNotes.value.trim(),
        createdAt: editingUserId ? (profile ? profile.createdAt : nowISO()) : nowISO(),
        updatedAt: nowISO()
    };
    
    if (editingUserId) {
        // Update existing
        users = users.map(u => u.id === editingUserId ? userData : u);
        profile = userData;
        pushAudit(`Updated user: ${name}`);
    } else {
        // Create new
        users.push(userData);
        profile = userData;
        pushAudit(`Created user: ${name}`);
    }
    
    localStorage.setItem('tna_users_v1', JSON.stringify(users));
    localStorage.setItem('tna_profile_v1', JSON.stringify(profile));
    
    closeUserModal();
    renderUserDisplay();
    loadUserSwitchDropdown();
    renderNotes();
    updateDashboard();
}

function deleteCurrentUser() {
    if (!profile || !profile.id) {
        alert('No user to delete');
        return;
    }
    
    if (!confirm(`Delete user "${profile.name}"? This cannot be undone.`)) {
        return;
    }
    
    const userName = profile.name;
    users = users.filter(u => u.id !== profile.id);
    profile = null;
    
    localStorage.setItem('tna_users_v1', JSON.stringify(users));
    localStorage.removeItem('tna_profile_v1');
    
    renderUserDisplay();
    loadUserSwitchDropdown();
    pushAudit(`Deleted user: ${userName}`);
    renderNotes();
    updateDashboard();
}

function openTeamModal() {
    if (!els.teamModalBackdrop) return;
    renderTeamList();
    els.teamModalBackdrop.style.display = 'flex';
}

function closeTeamModal() {
    if (els.teamModalBackdrop) els.teamModalBackdrop.style.display = 'none';
}

function renderTeamList() {
    if (!els.teamList) return;
    
    if (users.length === 0) {
        els.teamList.innerHTML = '<div class="small" style="color:var(--muted);padding:12px;text-align:center;">No team members. Create one to get started.</div>';
        return;
    }
    
    els.teamList.innerHTML = users.map(user => `
        <div style="padding:12px;margin-bottom:8px;border:1px solid var(--border);border-radius:6px;background:#fafafa;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                <div>
                    <div style="font-weight:600;color:#333;">${escapeHtml(user.name)}</div>
                    <div class="small" style="color:var(--muted);">${user.role}${user.branch ? ' • ' + escapeHtml(user.branch) : ''}</div>
                    ${user.gphc ? `<div class="small" style="color:var(--muted);">🔐 GPhC: ${escapeHtml(user.gphc)}</div>` : ''}
                </div>
                <div style="display:flex;gap:4px;">
                    <button class="btn ghost" style="font-size:11px;padding:4px 8px;" onclick="switchAndCloseTeam('${user.id}')">Switch</button>
                    <button class="btn ghost" style="font-size:11px;padding:4px 8px;" onclick="editFromTeam('${user.id}')">Edit</button>
                    <button class="btn ghost" style="font-size:11px;padding:4px 8px;color:#c8102e;" onclick="deleteFromTeam('${user.id}')">Delete</button>
                </div>
            </div>
        </div>
    `).join('');
}

function switchAndCloseTeam(userId) {
    switchToUser(userId);
    closeTeamModal();
}

function editFromTeam(userId) {
    const user = users.find(u => u.id === userId);
    if (user) {
        profile = {...user};
        editingUserId = user.id;
        openUserModal('edit');
    }
}

function deleteFromTeam(userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    
    if (!confirm(`Delete user "${user.name}"? This cannot be undone.`)) {
        return;
    }
    
    users = users.filter(u => u.id !== userId);
    localStorage.setItem('tna_users_v1', JSON.stringify(users));
    
    if (profile && profile.id === userId) {
        profile = null;
        localStorage.removeItem('tna_profile_v1');
        renderUserDisplay();
    }
    
    loadUserSwitchDropdown();
    renderTeamList();
    pushAudit(`Deleted user: ${user.name}`);
}

function loadProfileDisplay() {
    renderUserDisplay();
    loadUserSwitchDropdown();
}

// Initialize app
init();