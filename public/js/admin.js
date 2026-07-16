let currentAdminSection = 'overview';
let contentData = [];
let mediaData = [];

function showAdminSection(section) {
  currentAdminSection = section;
  document.querySelectorAll('.admin-section').forEach(el => el.classList.remove('active'));
  document.getElementById(`admin-${section}`)?.classList.add('active');
  document.querySelectorAll('.sidebar-nav-item').forEach(el => el.classList.remove('active'));
  if (event && event.target) event.target.classList.add('active');

  const titles = { overview: 'Dashboard Overview', content: 'Content Editor', media: 'Media Library', users: 'Registered Farmers', notifications: 'SMS Notifications', settings: 'Settings' };
  document.getElementById('admin-page-title').textContent = titles[section] || 'Admin';

  if (section === 'overview') loadStats();
  if (section === 'content') loadContent();
  if (section === 'media') loadMedia();
  if (section === 'users') loadUsers();
  if (section === 'notifications') loadNotifications();
}

async function loadStats() {
  try {
    const res = await fetch('/api/admin/stats');
    const stats = await res.json();
    document.getElementById('stat-farmers').textContent = stats.farmers || 0;
    document.getElementById('stat-farms').textContent = stats.farms || 0;
    document.getElementById('stat-pending').textContent = stats.pending_notifications || 0;
    document.getElementById('stat-recs').textContent = stats.recommendations || 0;
  } catch (e) { console.error('Stats load failed', e); }
}

async function loadContent() {
  try {
    const res = await fetch('/api/content');
    contentData = await res.json();
    renderContentList('all');
  } catch (e) { console.error('Content load failed', e); }
}

function filterContent(section) {
  document.querySelectorAll('.editor-tab').forEach(t => t.classList.remove('active'));
  if (event && event.target) event.target.classList.add('active');
  renderContentList(section);
}

function renderContentList(filter) {
  const container = document.getElementById('content-editor-list');
  const filtered = filter === 'all' ? contentData : contentData.filter(c => c.section === filter);

  container.innerHTML = filtered.map(item => `
    <div class="content-editor" style="margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
        <span style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--accent-green);font-weight:700;">${item.section}</span>
        <span style="font-size:0.75rem;color:var(--text-muted);">${item.key}</span>
      </div>
      <div class="editor-field">
        <div class="editor-field-label">English</div>
        <textarea class="form-textarea" rows="2" onblur="saveContent(${item.id}, 'text_en', this.value)">${item.text_en || ''}</textarea>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div class="editor-field"><div class="editor-field-label">Yoruba</div><textarea class="form-textarea" rows="2" onblur="saveContent(${item.id}, 'text_yo', this.value)">${item.text_yo || ''}</textarea></div>
        <div class="editor-field"><div class="editor-field-label">Hausa</div><textarea class="form-textarea" rows="2" onblur="saveContent(${item.id}, 'text_ha', this.value)">${item.text_ha || ''}</textarea></div>
        <div class="editor-field"><div class="editor-field-label">Igbo</div><textarea class="form-textarea" rows="2" onblur="saveContent(${item.id}, 'text_ig', this.value)">${item.text_ig || ''}</textarea></div>
        <div class="editor-field"><div class="editor-field-label">Pidgin</div><textarea class="form-textarea" rows="2" onblur="saveContent(${item.id}, 'text_pg', this.value)">${item.text_pg || ''}</textarea></div>
      </div>
      ${item.media_url ? `<div style="margin-top:8px;"><img src="${item.media_url}" style="max-height:100px;border-radius:8px;"></div>` : ''}
    </div>
  `).join('');
}

async function saveContent(id, field, value) {
  try {
    const item = contentData.find(c => c.id === id);
    if (!item) return;
    const update = { text_en: item.text_en, text_yo: item.text_yo, text_ha: item.text_ha, text_ig: item.text_ig, text_pg: item.text_pg };
    update[field] = value;
    await fetch(`/api/content/${id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update)
    });
    showAdminToast('Saved!');
  } catch (e) { showAdminToast('Save failed', 'error'); }
}

async function loadMedia() {
  try {
    const res = await fetch('/api/media');
    mediaData = await res.json();
    renderMediaGrid();
  } catch (e) { console.error('Media load failed', e); }
}

function renderMediaGrid() {
  const container = document.getElementById('media-grid');
  const filter = document.getElementById('media-filter')?.value;
  const filtered = filter ? mediaData.filter(m => m.section === filter) : mediaData;

  container.innerHTML = filtered.map(m => `
    <div class="media-item">
      <img src="${m.path}" alt="${m.original_name}">
      <div class="media-item-overlay">
        <span>${m.original_name.substring(0, 15)}...</span>
        <button class="media-delete" onclick="deleteMedia(${m.id})">x</button>
      </div>
    </div>
  `).join('') || '<p style="color:var(--text-secondary);grid-column:1/-1;text-align:center;">No media uploaded yet</p>';
}

async function handleMediaUpload(input) {
  if (!input.files?.length) return;
  const formData = new FormData();
  formData.append('file', input.files[0]);
  formData.append('section', document.getElementById('media-filter')?.value || 'general');
  try {
    await fetch('/api/media', { method: 'POST', body: formData });
    loadMedia();
    showAdminToast('Upload complete!');
  } catch (e) { showAdminToast('Upload failed', 'error'); }
}

async function deleteMedia(id) {
  if (!confirm('Delete this file?')) return;
  try {
    await fetch(`/api/media/${id}`, { method: 'DELETE' });
    loadMedia();
    showAdminToast('Deleted');
  } catch (e) { showAdminToast('Delete failed', 'error'); }
}

async function loadUsers() {
  document.getElementById('users-tbody').innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);">Loading farmers...</td></tr>';
}

async function loadNotifications() {
  try {
    const res = await fetch('/api/notifications/0');
    const data = await res.json();
    const list = document.getElementById('notifications-list');
    if (list) {
      list.innerHTML = data.length ? data.map(n => `
        <div style="padding:12px 0;border-bottom:1px solid var(--bg-tertiary);">
          <div style="font-size:0.875rem;">${n.message}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">${n.channel} | ${n.status} | ${new Date(n.created_at).toLocaleDateString()}</div>
        </div>
      `).join('') : '<p style="color:var(--text-secondary);">No notifications sent yet</p>';
    }
  } catch (e) { console.error('Notifications load failed', e); }
}

async function sendBulkSMS(e) {
  e.preventDefault();
  const state = document.getElementById('bulk-state').value;
  const message = document.getElementById('bulk-message').value;
  try {
    const res = await fetch('/api/notifications/bulk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, filter_state: state })
    });
    const data = await res.json();
    showAdminToast(`Queued ${data.queued} messages!`);
    document.getElementById('bulk-message').value = '';
  } catch (e) { showAdminToast('Failed to send', 'error'); }
}

function logout() {
  fetch('/api/admin/logout', { method: 'POST' }).then(() => {
    window.location.href = '/admin/login';
  });
}

function showAdminToast(msg, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

document.addEventListener('input', (e) => {
  if (e.target.id === 'bulk-message') {
    const count = e.target.value.length;
    const el = document.getElementById('sms-char-count');
    if (el) el.textContent = count;
  }
});

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('admin-overview')) loadStats();
});
