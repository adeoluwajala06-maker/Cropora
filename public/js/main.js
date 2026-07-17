const app = {
  currentSlide: 0,
  currentLang: localStorage.getItem('seedorra_lang') || 'en',
  userId: localStorage.getItem('seedorra_user_id') || null,
  currentSection: 'home',
  userCrops: [],
  diagnosisResult: null,
  recommendationResult: null,
  cameraStream: null,

  init() {
    this.currentLang = localStorage.getItem('seedorra_lang') || 'en';
    const theme = localStorage.getItem('seedorra_theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);

    const ls = document.getElementById('lang-select');
    if (ls) ls.value = this.currentLang;

    updatePageLanguage(this.currentLang);
    this.loadSettings();

    if (window.location.pathname === '/dashboard') {
      this.checkAuth();
      this.loadDashboard();
    }

    // Page refresh on back navigation
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        window.location.reload();
      }
    });
  },

  async loadSettings() {
    try {
      const res = await fetch('/api/settings');
      const settings = await res.json();
      this.settings = settings;

      // Apply logo
      const logoImgs = document.querySelectorAll('.logo-img');
      logoImgs.forEach(img => {
        if (settings.logo_path) img.src = settings.logo_path;
      });

      // Apply theme colors if set
      if (settings.theme_primary) {
        document.documentElement.style.setProperty('--accent-primary', settings.theme_primary);
      }
    } catch (e) {}
  },

  checkAuth() {
    if (!this.userId) {
      window.location.href = '/';
    }
  },

  changeLang(lang) {
    this.currentLang = lang;
    localStorage.setItem('seedorra_lang', lang);
    updatePageLanguage(lang);
    this.showToast(`Language changed to ${lang.toUpperCase()}`);
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('seedorra_theme', next);
    this.showToast(next === 'light' ? 'Light mode activated' : 'Dark mode activated');
  },

  // ===== WELCOME & ONBOARDING =====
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
    if (this.currentSlide < 3) { 
      this.currentSlide++; 
      this.updateCarousel(); 
    } else {
      this.showRegistration();
    }
  },

  prevSlide() {
    if (this.currentSlide > 0) {
      this.currentSlide--;
      this.updateCarousel();
    }
  },

  goToSlide(n) { 
    this.currentSlide = n; 
    this.updateCarousel(); 
  },

  updateCarousel() {
    for (let i = 0; i < 4; i++) {
      document.getElementById(`slide-${i}`).classList.toggle('hidden', i !== this.currentSlide);
    }

    // Update progress bar
    const progress = ((this.currentSlide + 1) / 4) * 100;
    document.getElementById('onboarding-progress').style.width = progress + '%';

    // Update back button visibility
    const backBtn = document.getElementById('onboarding-back');
    if (backBtn) backBtn.style.visibility = this.currentSlide === 0 ? 'hidden' : 'visible';

    // Update image
    const img = document.getElementById('onboarding-img');
    if (img && this.settings) {
      const imgKey = `onboarding_img_${this.currentSlide}`;
      if (this.settings[imgKey]) img.src = this.settings[imgKey];
    }

    // Update content text
    const titles = ['onboarding.slide0_title', 'onboarding.slide1_title', 'onboarding.slide2_title', 'onboarding.slide3_title'];
    const descs = ['onboarding.slide0_desc', 'onboarding.slide1_desc', 'onboarding.slide2_desc', 'onboarding.slide3_desc'];

    const titleEl = document.getElementById('onboarding-title');
    const descEl = document.getElementById('onboarding-desc');
    if (titleEl) titleEl.textContent = t(titles[this.currentSlide], this.currentLang);
    if (descEl) descEl.textContent = t(descs[this.currentSlide], this.currentLang);

    const btn = document.getElementById('onboarding-btn');
    if (btn) {
      btn.innerHTML = this.currentSlide === 3 ? '<span>GET STARTED</span><span>→</span>' : '<span>NEXT</span><span>→</span>';
    }
  },

  skipOnboarding() {
    this.showRegistration();
  },

  // ===== AUTH =====
  showLoginModal() {
    document.getElementById('login-modal').classList.remove('hidden');
    document.getElementById('register-modal')?.classList.add('hidden');
  },

  showRegisterModal() {
    document.getElementById('register-modal').classList.remove('hidden');
    document.getElementById('login-modal')?.classList.add('hidden');
  },

  closeAuthModal() {
    document.querySelectorAll('.auth-modal-overlay').forEach(m => m.classList.add('hidden'));
    document.querySelectorAll('.auth-error, .auth-success').forEach(el => el.classList.add('hidden'));
  },

  switchToRegister() {
    document.getElementById('login-modal').classList.add('hidden');
    document.getElementById('register-modal').classList.remove('hidden');
  },

  switchToLogin() {
    document.getElementById('register-modal').classList.add('hidden');
    document.getElementById('login-modal').classList.remove('hidden');
  },

  async handleLogin(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const errorEl = document.getElementById('login-error');

    try {
      const res = await fetch('/api/farmers/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await res.json();

      if (result.success) {
        localStorage.setItem('seedorra_user_id', result.id);
        localStorage.setItem('seedorra_lang', result.language);
        this.showToast(t('auth.welcome_back', this.currentLang));
        setTimeout(() => window.location.href = '/dashboard', 800);
      } else {
        errorEl.textContent = t('auth.login_error', this.currentLang);
        errorEl.classList.remove('hidden');
      }
    } catch (err) {
      errorEl.textContent = t('auth.login_error', this.currentLang);
      errorEl.classList.remove('hidden');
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
        localStorage.setItem('seedorra_user_id', result.id);
        localStorage.setItem('seedorra_lang', data.language);
        this.showToast('Account created! Welcome to Seedorra.');
        setTimeout(() => window.location.href = '/dashboard', 1000);
      } else {
        this.showToast(result.error || 'Registration failed', 'error');
      }
    } catch (err) {
      this.showToast('Network error. Please try again.', 'error');
    }
  },

  // ===== DASHBOARD =====
  async loadDashboard() {
    if (!this.userId) return;

    await this.loadUserProfile();
    this.loadWeather();
    this.loadNews();
    this.loadPrices();
    this.loadUserCrops();
    this.renderAlerts();
    updatePageLanguage(this.currentLang);
  },

  async loadUserProfile() {
    try {
      const res = await fetch('/api/farmers/me');
      if (res.ok) {
        const user = await res.json();
        this.userProfile = user;
        // Update profile photo if exists
        const profileImgs = document.querySelectorAll('.profile-photo');
        profileImgs.forEach(img => {
          if (user.profile_photo) img.src = user.profile_photo;
        });
      }
    } catch (e) {}
  },

  async loadUserCrops() {
    try {
      const res = await fetch('/api/farms');
      if (res.ok) {
        this.userCrops = await res.json();
        this.renderUserCrops();
        // Update yield estimator crop dropdown
        const yieldCrop = document.getElementById('yield-crop');
        if (yieldCrop && this.userCrops.length > 0) {
          yieldCrop.innerHTML = this.userCrops.map(c => 
            `<option value="${c.crop_type}">${c.crop_type.charAt(0).toUpperCase() + c.crop_type.slice(1)}</option>`
          ).join('');
        }
      }
    } catch (e) {}
  },

  renderUserCrops() {
    const container = document.getElementById('user-crops-list');
    if (!container) return;

    if (this.userCrops.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align: center; padding: 32px;">
          <div style="font-size: 3rem; margin-bottom: 16px;">🌱</div>
          <h3 style="margin-bottom: 8px;" data-i18n="dashboard.no_plants_title">No Crops Yet</h3>
          <p style="color: var(--text-secondary); font-size: 0.875rem; margin-bottom: 24px;" data-i18n="dashboard.no_plants_desc">Add crops to activate alerts, forecasts, reminders, and more</p>
          <button class="btn btn-primary" onclick="app.showAddCropModal()">+ Add Your First Crop</button>
        </div>`;
      return;
    }

    container.innerHTML = this.userCrops.map(c => `
      <div class="feature-card" style="margin-bottom: 12px;">
        <div class="card-icon green">🌾</div>
        <div class="feature-card-content">
          <div class="feature-card-title">${c.crop_type.charAt(0).toUpperCase() + c.crop_type.slice(1)}</div>
          <div class="feature-card-desc">${c.farm_size} ha • Planted: ${c.planting_date || 'N/A'}</div>
        </div>
      </div>
    `).join('');
  },

  async loadWeather() {
    try {
      const res = await fetch('/api/weather?location=Abuja');
      const data = await res.json();

      // Update weather widget with background
      const widget = document.getElementById('weather-widget');
      if (widget && data.background) {
        widget.style.backgroundImage = `url(${data.background})`;
        widget.style.backgroundSize = 'cover';
        widget.style.backgroundPosition = 'center';
      }

      document.getElementById('weather-location').textContent = '📍 ' + data.location;
      document.getElementById('weather-condition').textContent = data.current.condition;
      document.getElementById('weather-temp').textContent = data.current.temp + '°';

      const forecastHTML = data.forecast.map(day => `
        <div class="forecast-item">
          <div class="forecast-day">${day.day}</div>
          <div class="forecast-icon">${day.rainfall_chance > 50 ? '🌧️' : day.rainfall_chance > 20 ? '⛅' : '☀️'}</div>
          <div class="forecast-temp">${day.temp_high}° / ${day.temp_low}°</div>
        </div>
      `).join('');
      document.getElementById('weather-forecast').innerHTML = forecastHTML;

      // Update detail view
      const wd = document.getElementById('weather-detail');
      if (wd) {
        wd.innerHTML = `
          <div class="weather-widget" style="background-image: url(${data.background}); background-size: cover;">
            <div class="weather-widget-bg"></div>
            <div class="weather-widget-content">
              <div class="weather-main">
                <div>
                  <div class="weather-location">📍 ${data.location}</div>
                  <div class="weather-condition">${data.current.condition}</div>
                </div>
                <div class="weather-temp">${data.current.temp}°</div>
              </div>
            </div>
          </div>
          <div class="card">
            <div class="card-title">3-Day Forecast</div>
            <div class="weather-forecast">${forecastHTML}</div>
          </div>
          <div class="card">
            <div class="card-title">Farming Advisory</div>
            <div style="color:var(--text-secondary);line-height:1.6;">
              <p>🌱 <strong>${t('weather.planting', this.currentLang)}:</strong> ${data.advisory.planting}</p>
              <p>💧 <strong>${t('weather.irrigation', this.currentLang)}:</strong> ${data.advisory.irrigation}</p>
              <p>🐛 <strong>${t('weather.pest', this.currentLang)}:</strong> ${data.advisory.pest}</p>
            </div>
          </div>`;
      }

      if (data.fallback) {
        this.showToast('Using cached weather data. Add API key in admin for live updates.');
      }
    } catch (e) { console.error('Weather load failed', e); }
  },

  async loadNews() {
    try {
      const res = await fetch('/api/news');
      const news = await res.json();
      const container = document.getElementById('news-carousel');
      if (!container) return;

      container.innerHTML = news.map(n => `
        <div class="news-card">
          <img src="${n.image_url || 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=600'}" class="news-card-image" alt="${n.title}">
          <div class="news-card-content">
            <div class="news-card-title">${n.title}</div>
            <div class="news-card-source">${n.source}</div>
          </div>
        </div>
      `).join('');
    } catch (e) {}
  },

  async loadPrices() {
    try {
      const res = await fetch('/api/prices');
      const prices = await res.json();
      const container = document.getElementById('prices-section');
      if (!container) return;

      if (prices.length === 0) {
        container.innerHTML = `<p style="color: var(--text-secondary); text-align: center; padding: 24px;">${t('prices.empty', this.currentLang)}</p>`;
        return;
      }

      container.innerHTML = `
        <table class="price-table">
          <thead><tr><th>Commodity</th><th>Price</th><th>Unit</th><th>Market</th></tr></thead>
          <tbody>
            ${prices.slice(0, 10).map(p => `
              <tr>
                <td>${p.commodity}</td>
                <td class="price-value">₦${p.price.toLocaleString()}</td>
                <td>${p.unit}</td>
                <td>${p.market}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>`;
    } catch (e) {}
  },

  renderAlerts() {
    const alerts = [
      { type: 'warning', icon: '🌧️', title: 'Rain Alert', text: t('alert.rain', this.currentLang) },
      { type: 'success', icon: '💧', title: 'Irrigation Tip', text: t('alert.dry', this.currentLang) }
    ];
    const container = document.getElementById('alerts-container');
    if (!container) return;
    container.innerHTML = alerts.map(a => `
      <div class="alert-banner ${a.type}">
        <div class="alert-icon">${a.icon}</div>
        <div class="alert-content">
          <div class="alert-title">${a.title}</div>
          <div class="alert-text">${a.text}</div>
        </div>
      </div>
    `).join('');
  },

  // ===== NAVIGATION =====
  showSection(section) {
    // Reset diagnosis and recommendations when leaving their tabs
    if (this.currentSection === 'diagnose' && section !== 'diagnose') {
      this.diagnosisResult = null;
      document.getElementById('diagnose-result').innerHTML = '';
      this.stopCamera();
    }
    if (this.currentSection === 'recommend' && section !== 'recommend') {
      this.recommendationResult = null;
      document.getElementById('recommendations-list').innerHTML = '';
    }

    this.currentSection = section;

    const allSections = ['home','diagnose','recommend','calendar','weather','soil','yield','irrigation','rain','history','sms'];
    allSections.forEach(s => {
      const el = document.getElementById(`section-${s}`);
      if (el) el.classList.add('hidden');
    });

    const target = document.getElementById(`section-${section}`);
    if (target) target.classList.remove('hidden');

    // Update nav active states
    document.querySelectorAll('.bottom-nav-item, .sidebar-nav-item').forEach(el => el.classList.remove('active'));

    window.scrollTo(0, 0);

    if (section === 'recommend') this.loadRecommendations();
    if (section === 'calendar') this.renderCalendar();
    if (section === 'soil') this.renderSoilAdvisory();
    if (section === 'history') this.renderHistory();
    if (section === 'diagnose') this.renderDiagnosis();
  },

  // ===== RECOMMENDATIONS =====
  async loadRecommendations() {
    const list = document.getElementById('recommendations-list');
    if (!list) return;

    if (this.recommendationResult) {
      this.renderRecommendations(this.recommendationResult);
      return;
    }

    try {
      const res = await fetch('/api/recommendations');
      const data = await res.json();
      if (data.length === 0) {
        list.innerHTML = `
          <div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:2rem;margin-bottom:8px;">🤖</div>
            <p style="color:var(--text-secondary);">Click "Get Recommendations" to see AI suggestions</p>
          </div>`;
        return;
      }
      this.renderRecommendations(data);
    } catch (e) { console.error('Recommendations failed', e); }
  },

  renderRecommendations(data) {
    const list = document.getElementById('recommendations-list');
    list.innerHTML = data.map(r => `
      <div class="recommendation-card">
        <div class="recommendation-header">
          <div class="recommendation-crop">${r.crop}</div>
          <div class="confidence-badge">${r.confidence}% Match</div>
        </div>
        <div class="recommendation-advice">${r.advice}</div>
        <div class="recommendation-yield">📊 Expected Yield: ${r.yield_estimate}</div>
      </div>
    `).join('');
  },

  async getRecommendations() {
    const region = document.getElementById('rec-region').value;
    const season = document.getElementById('rec-season').value;
    try {
      const res = await fetch('/api/recommendations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location: region, season, soil_type: 'loamy' })
      });
      const data = await res.json();
      this.recommendationResult = data.recommendations;
      this.renderRecommendations(data.recommendations);
      this.showToast('Recommendations generated!');
    } catch (e) { this.showToast('Failed to get recommendations', 'error'); }
  },

  // ===== CALENDAR =====
  renderCalendar() {
    const calendar = document.getElementById('planting-calendar');
    if (!calendar) return;

    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    // Use user's crops if available, otherwise defaults
    const crops = this.userCrops.length > 0 
      ? this.userCrops.map((c, i) => {
          const defaults = {
            maize: { start: 3, end: 6, color: '#F1C40F' },
            rice: { start: 2, end: 5, color: '#4A90E2' },
            cassava: { start: 2, end: 4, color: '#7ED321' },
            yam: { start: 2, end: 4, color: '#E67E22' },
            tomato: { start: 8, end: 10, color: '#E74C3C' },
            sorghum: { start: 4, end: 7, color: '#9B59B6' },
            cowpea: { start: 5, end: 8, color: '#1ABC9C' },
            groundnut: { start: 4, end: 7, color: '#D4A017' },
            soybean: { start: 5, end: 8, color: '#27AE60' },
            pepper: { start: 2, end: 5, color: '#C0392B' }
          };
          const def = defaults[c.crop_type] || { start: 3, end: 6, color: '#4CAF50' };
          return { name: c.crop_type.charAt(0).toUpperCase() + c.crop_type.slice(1), ...def };
        })
      : [
        { name: 'Maize', start: 3, end: 6, color: '#F1C40F' },
        { name: 'Rice', start: 2, end: 5, color: '#4A90E2' },
        { name: 'Cassava', start: 2, end: 4, color: '#7ED321' },
        { name: 'Yam', start: 2, end: 4, color: '#E67E22' },
        { name: 'Tomato', start: 8, end: 10, color: '#E74C3C' },
        { name: 'Sorghum', start: 4, end: 7, color: '#9B59B6' }
      ];

    let html = '<div class="dashboard-grid">';
    crops.forEach(crop => {
      html += `<div class="card">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          <div style="width:12px;height:12px;border-radius:50%;background:${crop.color};"></div>
          <div style="font-weight:600;">${crop.name}</div>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">`;
      months.forEach((m, i) => {
        const active = i >= crop.start && i <= crop.end;
        html += `<div style="padding:4px 8px;border-radius:4px;font-size:0.75rem;background:${active ? crop.color : 'var(--bg-tertiary)'};color:${active ? '#000' : 'var(--text-secondary)'};opacity:${active ? 1 : 0.5};">${m}</div>`;
      });
      html += `</div><div style="margin-top:8px;font-size:0.75rem;color:var(--text-muted);">Best: ${months[crop.start]}-${months[crop.end]}</div></div>`;
    });
    html += '</div>';
    calendar.innerHTML = html;
  },

  // ===== SOIL =====
  renderSoilAdvisory() {
    const container = document.getElementById('soil-advisory');
    if (!container) return;
    const tips = [
      { icon: '🌿', title: 'Add Compost', desc: 'Mix organic compost into soil before planting. Improves water retention and nutrients.' },
      { icon: '🔥', title: 'Controlled Burning', desc: 'Carefully burn crop residues to add potash. Avoid during dry windy periods.' },
      { icon: '🔄', title: 'Crop Rotation', desc: 'Alternate legumes (cowpea, groundnut) with cereals (maize, sorghum) to restore nitrogen.' },
      { icon: '🧪', title: 'Lime Application', desc: 'Apply agricultural lime if soil is too acidic. Test soil pH first.' },
      { icon: '💧', title: 'Mulching', desc: 'Cover soil with dry grass or leaves to reduce evaporation and add organic matter.' }
    ];
    container.innerHTML = tips.map(t => `
      <div class="feature-card" style="margin-bottom:12px;">
        <div class="card-icon green">${t.icon}</div>
        <div class="feature-card-content">
          <div class="feature-card-title">${t.title}</div>
          <div class="feature-card-desc">${t.desc}</div>
        </div>
      </div>
    `).join('');
  },

  // ===== YIELD =====
  calculateYield() {
    const crop = document.getElementById('yield-crop').value;
    const size = parseFloat(document.getElementById('yield-size').value) || 1;
    const soil = document.getElementById('yield-soil').value;
    const yields = { maize: { avg: 3 }, rice: { avg: 4 }, cassava: { avg: 25 }, yam: { avg: 12 }, sorghum: { avg: 2.5 }, tomato: { avg: 18 }, cowpea: { avg: 1.5 }, groundnut: { avg: 2 }, soybean: { avg: 2.5 }, pepper: { avg: 10 } };
    const base = yields[crop]?.avg || 3;
    const multiplier = soil === 'excellent' ? 1.3 : soil === 'good' ? 1.1 : soil === 'average' ? 1.0 : 0.7;
    const total = (base * size * multiplier).toFixed(1);
    const revenue = (total * 150000).toLocaleString();
    document.getElementById('yield-result').innerHTML = `
      <div class="card" style="border-left:4px solid var(--accent-primary);">
        <div style="font-size:2rem;font-weight:700;color:var(--accent-primary);margin-bottom:8px;">${total} tonnes/ha</div>
        <div style="color:var(--text-secondary);margin-bottom:16px;">Estimated total yield for ${size} hectare(s)</div>
        <div style="background:var(--bg-tertiary);padding:16px;border-radius:8px;">
          <div style="font-size:0.875rem;color:var(--text-muted);margin-bottom:4px;">Estimated Revenue</div>
          <div style="font-size:1.25rem;font-weight:700;">₦${revenue}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">*Based on average market prices</div>
        </div>
      </div>`;
  },

  // ===== DIAGNOSIS =====
  renderDiagnosis() {
    const resultDiv = document.getElementById('diagnose-result');
    if (this.diagnosisResult && resultDiv) {
      resultDiv.innerHTML = this.renderDiagnosisResult(this.diagnosisResult);
    }
  },

  renderDiagnosisResult(data) {
    return `
      <div class="card" style="border-left:4px solid var(--accent-primary);margin-top:16px;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          <div class="card-icon green">✅</div>
          <div>
            <div style="font-weight:600;">${data.diagnosis}</div>
            <div style="font-size:0.875rem;color:var(--text-secondary);">Confidence: ${data.confidence}%</div>
          </div>
        </div>
        <div style="margin-bottom:12px;">
          <div style="font-weight:600;margin-bottom:4px;">Crop Type: ${data.crop_type}</div>
          <div style="font-weight:600;margin-bottom:4px;">Severity: <span style="color:${data.severity === 'High' ? 'var(--accent-red)' : data.severity === 'Medium' ? 'var(--accent-yellow)' : 'var(--accent-primary)'}">${data.severity}</span></div>
        </div>
        <div style="color:var(--text-secondary);line-height:1.6;margin-bottom:12px;">
          <strong>Treatment Plan:</strong><br>${data.treatment}
        </div>
        <button class="btn btn-sm btn-primary" onclick="app.saveDiagnosis()">${t('diagnosis.save', this.currentLang)}</button>
      </div>`;
  },

  async handleDiagnosePhoto(input) {
    if (!input.files?.length) return;
    this.showToast('Analyzing photo with AI...');

    const formData = new FormData();
    formData.append('image', input.files[0]);

    try {
      const res = await fetch('/api/diagnose', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      this.diagnosisResult = data;
      document.getElementById('diagnose-result').innerHTML = this.renderDiagnosisResult(data);
      this.showToast('Analysis complete!');
    } catch (e) {
      this.showToast('Analysis failed. Please try again.', 'error');
    }
  },

  async saveDiagnosis() {
    this.showToast('Saved to your records!');
  },

  // Camera functions
  async activateCamera() {
    try {
      const video = document.getElementById('camera-video');
      const preview = document.getElementById('camera-preview');

      this.cameraStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });

      video.srcObject = this.cameraStream;
      video.play();

      preview.classList.remove('hidden');
      document.getElementById('camera-placeholder').classList.add('hidden');
    } catch (err) {
      this.showToast('Camera access denied. Please use file upload instead.', 'error');
    }
  },

  stopCamera() {
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(track => track.stop());
      this.cameraStream = null;
    }
    const preview = document.getElementById('camera-preview');
    if (preview) preview.classList.add('hidden');
    const placeholder = document.getElementById('camera-placeholder');
    if (placeholder) placeholder.classList.remove('hidden');
  },

  capturePhoto() {
    const video = document.getElementById('camera-video');
    const canvas = document.getElementById('camera-canvas');
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async (blob) => {
      const formData = new FormData();
      formData.append('image', blob, 'camera-capture.jpg');

      this.showToast('Analyzing photo with AI...');
      try {
        const res = await fetch('/api/diagnose', {
          method: 'POST',
          body: formData
        });
        const data = await res.json();
        this.diagnosisResult = data;
        document.getElementById('diagnose-result').innerHTML = this.renderDiagnosisResult(data);
        this.showToast('Analysis complete!');
      } catch (e) {
        this.showToast('Analysis failed. Please try again.', 'error');
      }
    }, 'image/jpeg');
  },

  // ===== HISTORY =====
  async renderHistory() {
    const container = document.getElementById('history-content');
    if (!container) return;

    try {
      // Load diagnosis history
      const diagRes = await fetch('/api/diagnosis/history');
      const diagnoses = await diagRes.json();

      // Load recommendation history
      const recRes = await fetch('/api/recommendations');
      const recommendations = await recRes.json();

      let html = '<h3 class="section-title">Diagnosis History</h3>';

      if (diagnoses.length === 0) {
        html += `<p style="color: var(--text-secondary); padding: 16px;">${t('history.empty', this.currentLang)}</p>`;
      } else {
        html += diagnoses.map(d => `
          <div class="history-item">
            <div class="history-item-header">
              <div style="font-weight:600;">${d.diagnosis}</div>
              <div class="history-item-date">${new Date(d.created_at).toLocaleDateString()}</div>
            </div>
            ${d.image_path ? `<img src="${d.image_path}" class="history-item-image" alt="Diagnosis">` : ''}
            <div style="color:var(--text-secondary);font-size:0.875rem;">
              <p><strong>Crop:</strong> ${d.crop_type}</p>
              <p><strong>Confidence:</strong> ${d.confidence}%</p>
              <p><strong>Severity:</strong> ${d.severity}</p>
              <p><strong>Treatment:</strong> ${d.treatment}</p>
            </div>
          </div>
        `).join('');
      }

      html += '<h3 class="section-title" style="margin-top:32px;">Recommendation History</h3>';

      if (recommendations.length === 0) {
        html += `<p style="color: var(--text-secondary); padding: 16px;">No recommendations yet.</p>`;
      } else {
        html += recommendations.slice(0, 10).map(r => `
          <div class="history-item">
            <div class="history-item-header">
              <div style="font-weight:600;">${r.crop}</div>
              <div class="history-item-date">${new Date(r.created_at).toLocaleDateString()}</div>
            </div>
            <div style="color:var(--text-secondary);font-size:0.875rem;">
              <p>${r.advice}</p>
              <p><strong>Expected Yield:</strong> ${r.yield_estimate}</p>
            </div>
          </div>
        `).join('');
      }

      container.innerHTML = html;
    } catch (e) {
      container.innerHTML = `<p style="color: var(--text-secondary); padding: 16px;">${t('history.empty', this.currentLang)}</p>`;
    }
  },

  // ===== CHAT STARTERS =====
  askAI(question) {
    if (question.includes('grows best') || question.includes('best here')) {
      this.showSection('recommend');
      setTimeout(() => this.getRecommendations(), 500);
    } else if (question.includes('plant maize') || question.includes('planting time')) {
      this.showSection('calendar');
    } else if (question.includes('soil')) {
      this.showSection('soil');
    } else if (question.includes('pest')) {
      this.showSection('weather');
    } else {
      this.showToast('Opening: ' + question);
    }
  },

  // ===== CROPS =====
  showAddCropModal() { 
    document.getElementById('add-crop-modal').classList.remove('hidden'); 
  },

  closeModal() { 
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden')); 
  },

  async handleAddCrop(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      const res = await fetch('/api/farms', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(data) 
      });
      const result = await res.json();
      if (result.success) {
        this.closeModal(); 
        this.showToast('Crop added successfully!'); 
        e.target.reset();
        this.loadUserCrops();
      } else {
        this.showToast('Failed to add crop', 'error');
      }
    } catch (err) { 
      this.showToast('Failed to add crop', 'error'); 
    }
  },

  // ===== PROFILE =====
  toggleProfile() {
    const modal = document.getElementById('profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');

    const photoHtml = this.userProfile?.profile_photo 
      ? `<img src="${this.userProfile.profile_photo}" class="profile-photo" alt="Profile">`
      : `<div style="font-size:3rem;margin-bottom:8px;">👨‍🌾</div>`;

    document.getElementById('profile-content').innerHTML = `
      <div style="text-align:center;padding:16px 0;">
        ${photoHtml}
        <div style="font-weight:600;font-size:1.125rem;">${this.userProfile?.name || 'Farmer'}</div>
        <div style="color:var(--text-secondary);font-size:0.875rem;margin-top:4px;">ID: #${this.userId || 'Guest'}</div>
        <div style="color:var(--text-secondary);font-size:0.875rem;">${(this.currentLang).toUpperCase()}</div>
      </div>
      <div class="profile-photo-upload">
        <input type="file" id="profile-photo-input" accept="image/*" onchange="app.uploadProfilePhoto(this)">
        <label for="profile-photo-input">📷 ${t('profile.upload', this.currentLang)}</label>
      </div>
      <button class="btn btn-outline btn-block" onclick="app.toggleTheme()">🌓 Toggle Theme</button>
      <button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="app.logout()">${t('profile.logout', this.currentLang)}</button>`;
  },

  async uploadProfilePhoto(input) {
    if (!input.files?.length) return;
    const formData = new FormData();
    formData.append('photo', input.files[0]);

    try {
      const res = await fetch(`/api/farmers/${this.userId}/photo`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.path) {
        this.showToast('Profile photo updated!');
        document.querySelectorAll('.profile-photo').forEach(img => img.src = data.path);
      }
    } catch (e) {
      this.showToast('Upload failed', 'error');
    }
  },

  logout() {
    fetch('/api/farmers/logout', { method: 'POST' }).then(() => {
      localStorage.removeItem('seedorra_user_id');
      localStorage.removeItem('seedorra_lang');
      window.location.href = '/';
    });
  },

  // ===== TOAST =====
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
