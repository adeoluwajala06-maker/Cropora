let currentAdminSection = 'overview';
let contentData = [];
let mediaData = [];
let appSettings = {};

function showAdminSection(section) {
  currentAdminSection = section;
  document.querySelectorAll('.admin-section').forEach(el => el.classList.remove('active'));
  document.getElementById(`admin-${section}`)?.classList.add('active');
  document.querySelectorAll('.admin-nav-item').forEach(el => el.classList.remove('active'));
  event.target.closest('.admin-nav-item')?.classList.add('active');

  const titles = { 
    overview: 'Dashboard Overview', 
    content: 'Content Editor', 
    media: 'Media Library', 
    users: 'Registered Farmers', 
    notifications: 'SMS & WhatsApp Notifications', 
    settings: 'Settings' 
  };
  document.getElementById('admin-page-title').textContent = titles[section] || 'Admin';

  if (section === 'overview') loadStats();
  if (section === 'content') loadContent();
  if (section === 'media') loadMedia();
  if (section === 'users') loadUsers();
  if (section === 'notifications') loadNotifications();
  if (section === 'settings') loadSettings();
}

function toggleAdminTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
}

async function loadStats() {
  try {
    const res = await fetch('/api/admin/stats');
    const stats = await res.json();
    document.getElementById('stat-farmers').textContent = stats.farmers || 0;
    document.getElementById('stat-farms').textContent = stats.farms || 0;
    document.getElementById('stat-pending').textContent = stats.pending_notifications || 0;
    document.getElementById('stat-recs').textContent = stats.recommendations || 0;
    document.getElementById('stat-diagnoses').textContent = stats.diagnoses || 0;
  } catch (e) { console.error('Stats load failed', e); }
}

async function loadSettings() {
  try {
    const res = await fetch('/api/settings');
    appSettings = await res.json();

    // Populate theme colors
    if (appSettings.theme_primary) document.getElementById('theme-primary').value = appSettings.theme_primary;
    if (appSettings.theme_bg_light) document.getElementById('theme-bg-light').value = appSettings.theme_bg_light;
    if (appSettings.theme_bg_dark) document.getElementById('theme-bg-dark').value = appSettings.theme_bg_dark;

    // Populate API keys
    if (appSettings.nimet_api_key) document.getElementById('nimet-api-key').value = appSettings.nimet_api_key;
    if (appSettings.plantid_api_key) document.getElementById('plantid-api-key').value = appSettings.plantid_api_key;
    if (appSettings.owm_api_key) document.getElementById('owm-api-key').value = appSettings.owm_api_key;

    // Show current logo
    const logoImg = document.getElementById('current-logo');
    if (appSettings.logo_path) {
      logoImg.src = appSettings.logo_path;
      logoImg.style.display = 'block';
      document.getElementById('no-logo').style.display = 'none';
    } else {
      logoImg.style.display = 'none';
      document.getElementById('no-logo').style.display = 'block';
    }

    // Show onboarding previews
    for (let i = 0; i < 4; i++) {
      const key = `onboarding_img_${i}`;
      const img = document.getElementById(`onboarding-preview-${i}`);
      if (img && appSettings[key]) img.src = appSettings[key];
    }
  } catch (e) { console.error('Settings load failed', e); }
}

function updateThemeColor(key, value) {
  document.documentElement.style.setProperty(
    key === 'theme_primary' ? '--accent-primary' : 
    key === 'theme_bg_light' ? '--bg-primary' : '--bg-primary', 
    value
  );
}

async function saveThemeSettings() {
  const settings = {
    theme_primary: document.getElementById('theme-primary').value,
    theme_bg_light: document.getElementById('theme-bg-light').value,
    theme_bg_dark: document.getElementById('theme-bg-dark').value
  };
  try {
    await fetch('/api/settings/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
    showAdminToast('Theme settings saved!');
  } catch (e) { showAdminToast('Failed to save theme', 'error'); }
}

async function handleLogoUpload(input) {
  if (!input.files?.length) return;
  const formData = new FormData();
  formData.append('logo', input.files[0]);
  try {
    const res = await fetch('/api/admin/logo', { method: 'POST', body: formData });
    const data = await res.json();
    document.getElementById('current-logo').src = data.path;
    document.getElementById('current-logo').style.display = 'block';
    document.getElementById('no-logo').style.display = 'none';
    showAdminToast('Logo updated!');
  } catch (e) { showAdminToast('Logo upload failed', 'error'); }
}

async function updateOnboardingImage(index, input) {
  if (!input.files?.length) return;
  const formData = new FormData();
  formData.append('file', input.files[0]);
  formData.append('section', 'onboarding');
  try {
    const res = await fetch('/api/media', { method: 'POST', body: formData });
    const data = await res.json();
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: `onboarding_img_${index}`, value: data.path })
    });
    document.getElementById(`onboarding-preview-${index}`).src = data.path;
    showAdminToast(`Onboarding image ${index + 1} updated!`);
  } catch (e) { showAdminToast('Upload failed', 'error'); }
}

async function saveApiKeys() {
  const settings = {
    nimet_api_key: document.getElementById('nimet-api-key').value,
    plantid_api_key: document.getElementById('plantid-api-key').value,
    owm_api_key: document.getElementById('owm-api-key').value
  };
  try {
    await fetch('/api/settings/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
    showAdminToast('API keys saved! Weather and diagnosis will now use live data.');
  } catch (e) { showAdminToast('Failed to save API keys', 'error'); }
}

async function changeAdminPassword(e) {
  e.preventDefault();
  const current = document.getElementById('current-password').value;
  const newPass = document.getElementById('new-password').value;
  const confirm = document.getElementById('confirm-password').value;

  if (newPass !== confirm) {
    showAdminToast('New passwords do not match!', 'error');
    return;
  }

  try {
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: current, newPassword: newPass })
    });
    if (res.ok) {
      showAdminToast('Password updated successfully!');
      e.target.reset();
    } else {
      const data = await res.json();
      showAdminToast(data.error || 'Failed to update password', 'error');
    }
  } catch (e) { showAdminToast('Failed to update password', 'error'); }
}

async function scrapePrices() {
  const resultDiv = document.getElementById('scrape-result');
  resultDiv.innerHTML = '<p style="color:var(--text-secondary);">Scraping in progress...</p>';
  try {
    const res = await fetch('/api/prices/scrape');
    const data = await res.json();
    if (data.scraped > 0) {
      resultDiv.innerHTML = `<p style="color:var(--accent-primary);">✅ Scraped ${data.scraped} prices successfully!</p>`;
    } else {
      resultDiv.innerHTML = `<p style="color:var(--text-secondary);">⚠️ No new prices found. ${data.fromCache ? 'Using cached data.' : ''}</p>`;
    }
  } catch (e) {
    resultDiv.innerHTML = '<p style="color:var(--accent-red);">❌ Scraping failed. Please try again.</p>';
  }
}

async function loadContent() {
  try {
    const res = await fetch('/api/content');
    contentData = await res.json();
    renderContentList('all');
  } catch (e) { console.error('Content load failed', e); }
}

function searchContent(query) {
  renderContentList(document.getElementById('content-section-filter').value, query);
}

function filterContentSection(section) {
  renderContentList(section, document.getElementById('content-search').value);
}

function renderContentList(filter, search = '') {
  const container = document.getElementById('content-editor-list');
  let filtered = contentData;

  if (filter !== 'all') {
    filtered = filtered.filter(c => c.section === filter);
  }
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(c => 
      (c.key && c.key.toLowerCase().includes(q)) ||
      (c.text_en && c.text_en.toLowerCase().includes(q))
    );
  }

  container.innerHTML = filtered.map(item => `
    <div class="content-editor">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
        <span style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--accent-primary);font-weight:700;">${item.section}</span>
        <span style="font-size:0.75rem;color:var(--text-muted);">${item.key}</span>
      </div>
      <div class="editor-tabs">
        <button class="editor-tab active" onclick="switchLangTab(this, 'en-${item.id}')">English</button>
        <button class="editor-tab" onclick="switchLangTab(this, 'yo-${item.id}')">Yoruba</button>
        <button class="editor-tab" onclick="switchLangTab(this, 'ha-${item.id}')">Hausa</button>
        <button class="editor-tab" onclick="switchLangTab(this, 'ig-${item.id}')">Igbo</button>
        <button class="editor-tab" onclick="switchLangTab(this, 'pg-${item.id}')">Pidgin</button>
      </div>
      <div id="lang-content-en-${item.id}" class="lang-content">
        <textarea class="form-textarea" rows="3" onblur="saveContent(${item.id}, 'text_en', this.value)">${item.text_en || ''}</textarea>
      </div>
      <div id="lang-content-yo-${item.id}" class="lang-content hidden">
        <textarea class="form-textarea" rows="3" onblur="saveContent(${item.id}, 'text_yo', this.value)">${item.text_yo || ''}</textarea>
      </div>
      <div id="lang-content-ha-${item.id}" class="lang-content hidden">
        <textarea class="form-textarea" rows="3" onblur="saveContent(${item.id}, 'text_ha', this.value)">${item.text_ha || ''}</textarea>
      </div>
      <div id="lang-content-ig-${item.id}" class="lang-content hidden">
        <textarea class="form-textarea" rows="3" onblur="saveContent(${item.id}, 'text_ig', this.value)">${item.text_ig || ''}</textarea>
      </div>
      <div id="lang-content-pg-${item.id}" class="lang-content hidden">
        <textarea class="form-textarea" rows="3" onblur="saveContent(${item.id}, 'text_pg', this.value)">${item.text_pg || ''}</textarea>
      </div>
      ${item.media_url ? `<div style="margin-top:8px;"><img src="${item.media_url}" style="max-height:100px;border-radius:8px;"></div>` : ''}
    </div>
  `).join('');
}

function switchLangTab(btn, contentId) {
  const parent = btn.closest('.content-editor');
  parent.querySelectorAll('.editor-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  parent.querySelectorAll('.lang-content').forEach(c => c.classList.add('hidden'));
  parent.querySelector(`#lang-content-${contentId}`)?.classList.remove('hidden');
}

async function saveContent(id, field, value) {
  try {
    const item = contentData.find(c => c.id === id);
    if (!item) return;
    const update = { 
      text_en: item.text_en, text_yo: item.text_yo, 
      text_ha: item.text_ha, text_ig: item.text_ig, text_pg: item.text_pg 
    };
    update[field] = value;
    await fetch(`/api/content/${id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update)
    });
    item[field] = value;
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
        <button class="media-delete" onclick="deleteMedia(${m.id})">×</button>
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
  const tbody = document.getElementById('users-tbody');
  tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-secondary);padding:32px;">Loading farmers...</td></tr>';

  try {
    const res = await fetch('/api/admin/farmers');
    const users = await res.json();
    renderUsers(users);
  } catch (e) { 
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--accent-red);padding:32px;">Failed to load farmers</td></tr>';
  }
}

function renderUsers(users) {
  const tbody = document.getElementById('users-tbody');
  if (users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-secondary);padding:32px;">No farmers registered yet</td></tr>';
    return;
  }
  tbody.innerHTML = users.map(u => `
    <tr>
      <td>#${u.id}</td>
      <td>${u.name || '-'}</td>
      <td>${u.phone}</td>
      <td>${u.state || '-'}</td>
      <td>${u.lga || '-'}</td>
      <td>${u.language?.toUpperCase() || 'EN'}</td>
      <td>${u.farm_size || '-'} ha</td>
      <td>${new Date(u.created_at).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

function searchUsers(query) {
  // Simple client-side filter for now
  const rows = document.querySelectorAll('#users-tbody tr');
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(query.toLowerCase()) ? '' : 'none';
  });
}

async function loadNotifications() {
  try {
    const res = await fetch('/api/notifications/0');
    const data = await res.json();
    const list = document.getElementById('notifications-list');
    if (list) {
      list.innerHTML = data.length ? data.map(n => `
        <div style="padding:12px 0;border-bottom:1px solid var(--border-color);">
          <div style="font-size:0.875rem;">${n.message}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">${n.channel} | ${n.status} | ${new Date(n.created_at).toLocaleDateString()}</div>
        </div>
      `).join('') : '<p style="color:var(--text-secondary);">No notifications sent yet</p>';
    }
  } catch (e) { console.error('Notifications load failed', e); }
}

async function sendBulkMessage(e) {
  e.preventDefault();
  const channel = document.getElementById('bulk-channel').value;
  const state = document.getElementById('bulk-state').value;
  const message = document.getElementById('bulk-message').value;
  try {
    const res = await fetch('/api/notifications/bulk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, filter_state: state, channel })
    });
    const data = await res.json();
    showAdminToast(`Queued ${data.queued} ${channel} messages!`);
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
