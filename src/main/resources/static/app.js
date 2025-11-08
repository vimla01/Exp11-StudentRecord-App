const baseUrl = '/api/students';

let currentEditId = null;
let allStudents = [];

const qs = (s) => document.querySelector(s);
const qsa = (s) => Array.from(document.querySelectorAll(s));

document.addEventListener('DOMContentLoaded', () => {
    const form = qs('#studentForm');
    const addBtn = qs('#addBtn');
    const updateBtn = qs('#updateBtn');
    const cancelBtn = qs('#cancelBtn');
    const msg = qs('#message');
    const err = qs('#errorBox');
    const filterBox = qs('#filterBox');

    // initial load
    loadStudents();

    // Add (when not editing)
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearBanners();

        const payload = readForm();
        const validation = validate(payload);
        if (!validation.ok) return showErr(validation.message);

        if (currentEditId !== null) {
            // in edit mode, prevent submit (use Update button)
            return;
        }

        disableDuring(addBtn, 'Adding…', async () => {
            const res = await fetch(baseUrl, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            await handleResponse(res, {
                201: async () => {
                    showMsg('Student added successfully.');
                    form.reset();
                    await loadStudents();
                }
            });
        });
    });

    // Update (edit mode)
    updateBtn.addEventListener('click', async () => {
        clearBanners();
        if (currentEditId === null) return;

        const payload = readForm();
        const validation = validate(payload);
        if (!validation.ok) return showErr(validation.message);

        disableDuring(updateBtn, 'Updating…', async () => {
            const res = await fetch(`${baseUrl}/${currentEditId}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            await handleResponse(res, {
                200: async () => {
                    showMsg('Student updated.');
                    resetFormMode();
                    await loadStudents();
                }
            });
        });
    });

    // Cancel edit
    cancelBtn.addEventListener('click', () => {
        resetFormMode();
        form.reset();
        clearBanners();
        showMsg('Edit cancelled.');
    });

    // Filter
    filterBox.addEventListener('input', () => renderTable(filterStudents(filterBox.value)));

    // Utils in scope
    function readForm() {
        return {
            rollNumber: qs('#rollNumber').value.trim(),
            firstName: qs('#firstName').value.trim(),
            lastName:  qs('#lastName').value.trim(),
            email:     qs('#email').value.trim()
        };
    }

    function validate(d) {
        if (!d.rollNumber || !d.firstName || !d.lastName) {
            return { ok:false, message: 'Roll Number, First Name, and Last Name are required.' };
        }
        return { ok:true };
    }

    function resetFormMode() {
        currentEditId = null;
        qs('#studentId').value = '';
        qs('#formTitle').textContent = 'Add Student';
        addBtn.classList.remove('hidden');
        updateBtn.classList.add('hidden');
        cancelBtn.classList.add('hidden');
    }

    function enterEditMode(student) {
        currentEditId = student.id;
        qs('#studentId').value = student.id;
        qs('#rollNumber').value = student.rollNumber || '';
        qs('#firstName').value  = student.firstName || '';
        qs('#lastName').value   = student.lastName || '';
        qs('#email').value      = student.email || '';
        qs('#formTitle').textContent = `Edit Student #${student.id}`;
        addBtn.classList.add('hidden');
        updateBtn.classList.remove('hidden');
        cancelBtn.classList.remove('hidden');
        clearBanners();
        showMsg('Loaded student into form. Make changes then click Update.');
    }

    async function loadStudents() {
        const tbody = qs('#studentsTbody');
        tbody.innerHTML = `<tr><td colspan="5" class="muted">Loading…</td></tr>`;
        try {
            const res = await fetch(baseUrl);
            if (!res.ok) throw new Error('Failed to load');
            allStudents = await res.json();
            renderTable(allStudents);
        } catch {
            tbody.innerHTML = `<tr><td colspan="5" class="muted">Error loading students.</td></tr>`;
        }
    }

    function filterStudents(q) {
        const s = q.trim().toLowerCase();
        if (!s) return allStudents;
        return allStudents.filter(x =>
            (x.rollNumber || '').toLowerCase().includes(s) ||
            (x.firstName  || '').toLowerCase().includes(s) ||
            (x.lastName   || '').toLowerCase().includes(s)
        );
    }

    function renderTable(rows) {
        const tbody = qs('#studentsTbody');
        if (!rows || rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="muted">No students yet.</td></tr>`;
            return;
        }
        tbody.innerHTML = '';
        rows.forEach(s => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td>${escapeHtml(s.rollNumber || '')}</td>
        <td>${escapeHtml(s.firstName || '')}</td>
        <td>${escapeHtml(s.lastName || '')}</td>
        <td>${escapeHtml(s.email || '')}</td>
        <td>
          <div style="display:flex;gap:8px;">
            <button class="ghost" data-act="edit">Edit</button>
            <button class="danger" data-act="del">Delete</button>
          </div>
        </td>
      `;
            tr.querySelector('[data-act="edit"]').addEventListener('click', () => enterEditMode(s));
            tr.querySelector('[data-act="del"]').addEventListener('click', () => deleteStudent(s.id));
            tbody.appendChild(tr);
        });
    }

    async function deleteStudent(id) {
        clearBanners();
        const btn = findRowButton(id, 'del');
        await disableDuring(btn, 'Deleting…', async () => {
            const res = await fetch(`${baseUrl}/${id}`, { method: 'DELETE' });
            await handleResponse(res, {
                204: async () => {
                    showMsg('Student deleted.');
                    if (currentEditId === id) resetFormMode();
                    await loadStudents();
                }
            });
        });
    }

    // Generic response handler with JSON error support
    async function handleResponse(res, okHandlers = {}) {
        if (okHandlers[res.status]) {
            return okHandlers[res.status]();
        }
        // Try to read JSON error
        let txt = 'Unexpected error';
        try {
            const data = await res.json();
            if (data && data.error) txt = data.error;
        } catch {
            try { txt = await res.text(); } catch {}
        }
        // Map common statuses
        if (res.status === 400) return showErr(txt || 'Bad request');
        if (res.status === 404) return showErr(txt || 'Not found');
        if (res.status === 409) return showErr(txt || 'Conflict');
        return showErr(`${res.status}: ${txt}`);
    }

    function showMsg(t){ msg.textContent = t; msg.style.display='block'; }
    function showErr(t){ err.textContent = t; err.style.display='block'; }
    function clearBanners(){ msg.style.display='none'; err.style.display='none'; }

    async function disableDuring(button, label, fn){
        const btn = button || { disabled:false, textContent:'' };
        const prevText = btn.textContent;
        if (button) { btn.disabled = true; btn.textContent = label; }
        try { await fn(); }
        finally { if (button){ btn.disabled = false; btn.textContent = prevText; } }
    }

    function findRowButton(id, act){
        // Not strictly necessary (we disable only clicked button), kept for completeness
        return null;
    }

    function escapeHtml(s){
        return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }
});
