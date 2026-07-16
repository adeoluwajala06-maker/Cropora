const app = {
  currentSlide: 0,
  currentLang: localStorage.getItem('cropora_lang') || 'en',
  userId: localStorage.getItem('cropora_user_id') || null,
  currentSection: 'home',

  init() {
    this.currentLang = localStorage.getItem('cropora_lang') || 'en';
    const ls = document.getElementById('lang-select');
    if (ls) ls.value = this.currentLang;
    updatePageLanguage(this.currentLang);
    if (window.location.pathname === '/dashboard') this.loadDashboard();
  },

  changeLang(lang) {
    this.currentLang = lang;
    localStorage.setItem('cropora_lang', lang);
    updatePageLanguage(lang);
    this.showToast(`Language changed to ${lang.toUpperCase()}`);
  },

  showWelcome() {
    this.hideAllScreens();
    document.getElementById('welcome-screen').classList.remove('hidden');
  },

  showOnboarding() {
    this.hideAllScreens();
    document.getElementById('onboarding-screen').classList.remove('hidden');
    this.currentSlide = 0;
    this.updateCarousel();
  },

  hideAllScreens() {
    document.getElementById('welcome-screen')?.classList.add('hidden');
    document.getElementById('onboarding-screen')?.classList.add('hidden');
    document.getElementById('registration-screen')?.classList.add('hidden');
  },

  nextSlide() {
    if (this.currentSlide < 3) { this.currentSlide++; this.updateCarousel(); }
    else this.showRegistration();
  },

  goToSlide(n) { this.currentSlide = n; this.updateCarousel(); },

  updateCarousel() {
    for (let i = 0; i < 4; i++) {
      document.getElementById(`slide-${i}`).classList.toggle('hidden', i !== this.currentSlide);
    }
    document.querySelectorAll('.dot').forEach((d, i) => d.classList.toggle('active', i === this.currentSlide));
    const btn = document.getElementById('onboarding-btn');
    if (btn) {
      btn.innerHTML = this.currentSlide === 3 ? '<span>GET STARTED</span><span>→</span>' : '<span>NEXT</span><span>→</span>';
      btn.onclick = this.currentSlide === 3 ? () => this.showRegistration() : () => this.nextSlide();
    }
  },

  showRegistration() {
    this.hideAllScreens();
    document.getElementById('registration-screen').classList.remove('hidden');
  },

  updateLGAs(state) {
    const lgaMap = {
      'Kano': ['Fagge','Dala','Gwale','Kano Municipal','Nasarawa','Tarauni'],
      'Lagos': ['Ikeja','Eti-Osa','Alimosho','Kosofe','Mushin','Oshodi-Isolo'],
      'Kaduna': ['Kaduna North','Kaduna South','Chikun','Zaria','Sabon Gari'],
      'Oyo': ['Ibadan North','Ibadan South-West','Egbeda','Ogbomosho','Saki'],
      'Rivers': ['Port Harcourt','Obio-Akpor','Ikwerre','Eleme','Bonny'],
      'FCT': ['Abuja Municipal','Bwari','Kuje','Gwagwalada','Abaji']
    };
    const lgas = lgaMap[state] || ['Select LGA first'];
    document.getElementById('lga-select').innerHTML = lgas.map(l => `<option value="${l}">${l}</option>`).join('');
  },

  async handleRegister(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      const res = await fetch('/api/farmers/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      if (result.success) {
        localStorage.setItem('cropora_user_id', result.id);
        localStorage.setItem('cropora_lang', data.language);
        this.showToast('Account created! Welcome to Cropora.');
        setTimeout(() => window.location.href = '/dashboard', 1000);
      } else {
        this.showToast(result.error || 'Registration failed', 'error');
      }
    } catch (err) {
      this.showToast('Network error. Please try again.', 'error');
    }
  },

  async loadDashboard() {
    if (!this.userId) return;
    this.loadWeather(); this.loadRecommendations(); this.renderAlerts();
    updatePageLanguage(this.currentLang);
  },

  async loadWeather() {
    try {
      const res = await fetch('/api/weather?location=Abuja');
      const data = await res.json();
      document.getElementById('weather-location').textContent = '\ud83d\udccd ' + data.location;
      document.getElementById('weather-condition').textContent = data.current.condition;
      document.getElementById('weather-temp').textContent = data.current.temp + '\u00b0';
      const forecastHTML = data.forecast.map(day => `
        <div class="forecast-item">
          <div class="forecast-day">${day.day}</div>
          <div class="forecast-icon">${day.rainfall_chance > 50 ? '\ud83c\udf27\ufe0f' : day.rainfall_chance > 20 ? '\u26c5' : '\u2600\ufe0f'}</div>
          <div class="forecast-temp">${day.temp_high}\u00b0 / ${day.temp_low}\u00b0</div>
        </div>
      `).join('');
      document.getElementById('weather-forecast').innerHTML = forecastHTML;
      const wd = document.getElementById('weather-detail');
      if (wd) wd.innerHTML = `
        <div class="weather-widget"><div class="weather-main"><div><div class="weather-location">\ud83d\udccd ${data.location}</div><div class="weather-condition">${data.current.condition}</div></div><div class="weather-temp">${data.current.temp}\u00b0</div></div></div>
        <div class="card"><div class="card-title">3-Day Forecast</div><div class="weather-forecast">${forecastHTML}</div></div>
        <div class="card"><div class="card-title">Farming Advisory</div><div style="color:var(--text-secondary);line-height:1.6;"><p>\ud83c\udf31 <strong>Planting:</strong> ${data.advisory.planting}</p><p>\ud83d\udca7 <strong>Irrigation:</strong> ${data.advisory.irrigation}</p><p>\ud83d\udc1b <strong>Pest Alert:</strong> ${data.advisory.pest}</p></div></div>`;
    } catch (e) { console.error('Weather load failed', e); }
  },

  renderAlerts() {
    const alerts = [
      { type: 'warning', icon: '\ud83c\udf27\ufe0f', title: 'Rain Alert', text: t('alert.rain', this.currentLang) },
      { type: 'success', icon: '\ud83d\udca7', title: 'Irrigation Tip', text: t('alert.dry', this.currentLang) }
    ];
    const container = document.getElementById('alerts-container');
    if (!container) return;
    container.innerHTML = alerts.map(a => `
      <div class="alert-banner ${a.type}"><div class="alert-icon">${a.icon}</div><div class="alert-content"><div class="alert-title">${a.title}</div><div class="alert-text">${a.text}</div></div></div>
    `).join('');
  },

  showSection(section) {
    this.currentSection = section;
    ['home','diagnose','recommend','calendar','weather','soil','yield','sms'].forEach(s => {
      const el = document.getElementById(`section-${s}`);
      if (el) el.classList.add('hidden');
    });
    const target = document.getElementById(`section-${section}`);
    if (target) target.classList.remove('hidden');
    document.querySelectorAll('.bottom-nav-item, .sidebar-nav-item').forEach(el => el.classList.remove('active'));
    window.scrollTo(0, 0);
    if (section === 'recommend') this.loadRecommendations();
    if (section === 'calendar') this.renderCalendar();
    if (section === 'soil') this.renderSoilAdvisory();
  },

  async loadRecommendations() {
    const list = document.getElementById('recommendations-list');
    if (!list) return;
    try {
      const res = await fetch('/api/recommendations/' + this.userId);
      const data = await res.json();
      if (data.length === 0) {
        list.innerHTML = '<div class="card" style="text-align:center;padding:32px;"><div style="font-size:2rem;margin-bottom:8px;">\ud83e\udd16</div><p style="color:var(--text-secondary);">Click "Get Recommendations" to see AI suggestions</p></div>';
        return;
      }
      list.innerHTML = data.map(r => `
        <div class="recommendation-card"><div class="recommendation-header"><div class="recommendation-crop">${r.crop}</div><div class="confidence-badge">${r.confidence}% Match</div></div><div class="recommendation-advice">${r.advice}</div><div class="recommendation-yield">\ud83d\udcca Expected Yield: ${r.yield_estimate}</div></div>
      `).join('');
    } catch (e) { console.error('Recommendations failed', e); }
  },

  async getRecommendations() {
    const region = document.getElementById('rec-region').value;
    const season = document.getElementById('rec-season').value;
    try {
      await fetch('/api/recommendations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: this.userId, location: region, season, soil_type: 'loamy' })
      });
      this.loadRecommendations();
      this.showToast('Recommendations generated!');
    } catch (e) { this.showToast('Failed to get recommendations', 'error'); }
  },

  renderCalendar() {
    const calendar = document.getElementById('planting-calendar');
    if (!calendar) return;
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const crops = [
      { name: 'Maize', start: 3, end: 6, color: '#F1C40F' },
      { name: 'Rice', start: 2, end: 5, color: '#4A90E2' },
      { name: 'Cassava', start: 2, end: 4, color: '#7ED321' },
      { name: 'Yam', start: 2, end: 4, color: '#E67E22' },
      { name: 'Tomato', start: 8, end: 10, color: '#E74C3C' },
      { name: 'Sorghum', start: 4, end: 7, color: '#9B59B6' }
    ];
    let html = '<div class="dashboard-grid">';
    crops.forEach(crop => {
      html += `<div class="card"><div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;"><div style="width:12px;height:12px;border-radius:50%;background:${crop.color};"></div><div style="font-weight:600;">${crop.name}</div></div><div style="display:flex;gap:4px;flex-wrap:wrap;">`;
      months.forEach((m, i) => {
        const active = i >= crop.start && i <= crop.end;
        html += `<div style="padding:4px 8px;border-radius:4px;font-size:0.75rem;background:${active ? crop.color : 'var(--bg-tertiary)'};color:${active ? '#000' : 'var(--text-secondary)'};opacity:${active ? 1 : 0.5};">${m}</div>`;
      });
      html += `</div><div style="margin-top:8px;font-size:0.75rem;color:var(--text-muted);">Best: ${months[crop.start]}-${months[crop.end]}</div></div>`;
    });
    html += '</div>';
    calendar.innerHTML = html;
  },

  renderSoilAdvisory() {
    const container = document.getElementById('soil-advisory');
    if (!container) return;
    const tips = [
      { icon: '\ud83c\udf3f', title: 'Add Compost', desc: 'Mix organic compost into soil before planting. Improves water retention and nutrients.' },
      { icon: '\ud83d\udd25', title: 'Controlled Burning', desc: 'Carefully burn crop residues to add potash. Avoid during dry windy periods.' },
      { icon: '\ud83d\udd04', title: 'Crop Rotation', desc: 'Alternate legumes (cowpea, groundnut) with cereals (maize, sorghum) to restore nitrogen.' },
      { icon: '\ud83e\udea8', title: 'Lime Application', desc: 'Apply agricultural lime if soil is too acidic. Test soil pH first.' },
      { icon: '\ud83d\udca7', title: 'Mulching', desc: 'Cover soil with dry grass or leaves to reduce evaporation and add organic matter.' }
    ];
    container.innerHTML = tips.map(t => `
      <div class="feature-card" style="margin-bottom:12px;"><div class="card-icon green">${t.icon}</div><div class="feature-card-content"><div class="feature-card-title">${t.title}</div><div class="feature-card-desc">${t.desc}</div></div></div>
    `).join('');
  },

  calculateYield() {
    const crop = document.getElementById('yield-crop').value;
    const size = parseFloat(document.getElementById('yield-size').value) || 1;
    const soil = document.getElementById('yield-soil').value;
    const yields = { maize: { avg: 3 }, rice: { avg: 4 }, cassava: { avg: 25 }, yam: { avg: 12 }, sorghum: { avg: 2.5 }, tomato: { avg: 18 } };
    const base = yields[crop].avg;
    const multiplier = soil === 'excellent' ? 1.3 : soil === 'good' ? 1.1 : soil === 'average' ? 1.0 : 0.7;
    const total = (base * size * multiplier).toFixed(1);
    const revenue = (total * 150000).toLocaleString();
    document.getElementById('yield-result').innerHTML = `
      <div class="card" style="border-left:4px solid var(--accent-green);"><div style="font-size:2rem;font-weight:700;color:var(--accent-green);margin-bottom:8px;">${total} tonnes/ha</div><div style="color:var(--text-secondary);margin-bottom:16px;">Estimated total yield for ${size} hectare(s)</div><div style="background:var(--bg-tertiary);padding:16px;border-radius:8px;"><div style="font-size:0.875rem;color:var(--text-muted);margin-bottom:4px;">Estimated Revenue</div><div style="font-size:1.25rem;font-weight:700;">\u20a6${revenue}</div><div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">*Based on average market prices</div></div></div>`;
  },

  showAddCropModal() { document.getElementById('add-crop-modal').classList.remove('hidden'); },
  closeModal() { document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden')); },

  async handleAddCrop(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.user_id = this.userId;
    try {
      await fetch('/api/farms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      this.closeModal(); this.showToast('Crop added successfully!'); e.target.reset();
    } catch (err) { this.showToast('Failed to add crop', 'error'); }
  },

  toggleProfile() {
    const modal = document.getElementById('profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    document.getElementById('profile-content').innerHTML = `
      <div style="text-align:center;padding:16px 0;"><div style="font-size:3rem;margin-bottom:8px;">\ud83d\udc68\u200d\ud83c\udf3e</div><div style="font-weight:600;font-size:1.125rem;">Farmer ID: #${this.userId || 'Guest'}</div><div style="color:var(--text-secondary);font-size:0.875rem;margin-top:4px;">${(localStorage.getItem('cropora_lang') || 'EN').toUpperCase()}</div></div>
      <button class="btn btn-outline btn-block" onclick="localStorage.clear(); window.location.href='/'">Logout</button>`;
  },

  async askAI(question) {
    this.showToast('Connecting to Cropora AI...');
    setTimeout(() => { this.showToast('AI response: ' + question + ' - Check recommendations tab!'); }, 1500);
  },

  handleDiagnosePhoto(input) {
    if (!input.files?.length) return;
    this.showToast('Analyzing photo with AI...');
    setTimeout(() => {
      document.getElementById('diagnose-result').innerHTML = `
        <div class="card" style="border-left:4px solid var(--accent-green);margin-top:16px;"><div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;"><div class="card-icon green">\u2705</div><div><div style="font-weight:600;">Analysis Complete</div><div style="font-size:0.875rem;color:var(--text-secondary);">Confidence: 94%</div></div></div><div style="color:var(--text-secondary);line-height:1.6;margin-bottom:12px;"><strong>Diagnosis:</strong> Healthy leaf with minor nitrogen deficiency.<br><strong>Treatment:</strong> Apply NPK 20-10-10 fertilizer. Ensure adequate watering.</div><button class="btn btn-sm btn-primary" onclick="app.showToast('Saved to your records')">Save Result</button></div>`;
    }, 2000);
  },

  showToast(message, type = 'success') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
};

document.addEventListener('DOMContentLoaded', () => app.init());
