require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const cron = require('node-cron');
const axios = require('axios');
const cors = require('cors');
const { db, initDB } = require('./models/db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'cropora_secret_key_2024',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// Initialize database
initDB();

// Multer config for uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/'),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ============ AUTH MIDDLEWARE ============
const requireAuth = (req, res, next) => {
  if (req.session.adminId) next();
  else res.redirect('/admin/login');
};

// ============ VIEWS ROUTES ============
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'views', 'dashboard.html')));
app.get('/admin/login', (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin', 'login.html')));
app.get('/admin', requireAuth, (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin', 'dashboard.html')));
app.get('/sms', (req, res) => res.sendFile(path.join(__dirname, 'views', 'sms-interface.html')));

// ============ API: CONTENT / CMS ============
app.get('/api/content', (req, res) => {
  const { section, lang } = req.query;
  const col = 'text_' + (lang || 'en');
  let sql = `SELECT id, section, key, ${col} as text, media_url FROM content`;
  const params = [];
  if (section) { sql += ' WHERE section = ?'; params.push(section); }
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/content/:id', requireAuth, (req, res) => {
  const { text_en, text_yo, text_ha, text_ig, text_pg } = req.body;
  db.run(`UPDATE content SET text_en=?, text_yo=?, text_ha=?, text_ig=?, text_pg=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
    [text_en, text_yo, text_ha, text_ig, text_pg, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ updated: this.changes });
    });
});

// ============ API: MEDIA ============
app.get('/api/media', requireAuth, (req, res) => {
  db.all("SELECT * FROM media ORDER BY uploaded_at DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/media', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  db.run("INSERT INTO media (filename, original_name, path, section) VALUES (?, ?, ?, ?)",
    [req.file.filename, req.file.originalname, '/uploads/' + req.file.filename, req.body.section || 'general'],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, path: '/uploads/' + req.file.filename });
    });
});

app.delete('/api/media/:id', requireAuth, (req, res) => {
  db.get("SELECT * FROM media WHERE id = ?", [req.params.id], (err, row) => {
    if (!row) return res.status(404).json({ error: 'Not found' });
    const fs = require('fs');
    try { fs.unlinkSync(path.join(__dirname, 'public', row.path)); } catch(e) {}
    db.run("DELETE FROM media WHERE id = ?", [req.params.id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ deleted: this.changes });
    });
  });
});

// ============ API: ADMIN AUTH ============
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  db.get("SELECT * FROM admin WHERE username = ?", [username], (err, row) => {
    if (!row || !bcrypt.compareSync(password, row.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    req.session.adminId = row.id;
    res.json({ success: true });
  });
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// ============ API: FARMER REGISTRATION & PROFILE ============
app.post('/api/farmers/register', (req, res) => {
  const { phone, name, location, state, lga, language, farm_size, soil_type } = req.body;
  db.run(`INSERT INTO users (phone, name, location, state, lga, language, farm_size, soil_type) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [phone, name, location, state, lga, language || 'en', farm_size, soil_type],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(409).json({ error: 'Phone already registered' });
        }
        return res.status(500).json({ error: err.message });
      }
      res.json({ id: this.lastID, success: true });
    });
});

app.get('/api/farmers/:id', (req, res) => {
  db.get("SELECT * FROM users WHERE id = ?", [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Farmer not found' });
    res.json(row);
  });
});

// ============ API: CROPS / FARMS ============
app.post('/api/farms', (req, res) => {
  const { user_id, crop_type, farm_size, soil_type, planting_date } = req.body;
  db.run(`INSERT INTO farms (user_id, crop_type, farm_size, soil_type, planting_date) VALUES (?, ?, ?, ?, ?)`,
    [user_id, crop_type, farm_size, soil_type, planting_date],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    });
});

app.get('/api/farms/:user_id', (req, res) => {
  db.all("SELECT * FROM farms WHERE user_id = ?", [req.params.user_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ============ API: AI RECOMMENDATIONS ============
app.post('/api/recommendations', (req, res) => {
  const { user_id, location, season, soil_type } = req.body;

  // AI Logic for Nigerian crops by region/season
  const cropsDB = {
    'north': {
      'rainy': [
        { crop: 'Maize', confidence: 92, advice: 'Plant between May-June. Ensure adequate spacing of 75cm between rows.', yield: '3-4 tonnes/hectare' },
        { crop: 'Sorghum', confidence: 88, advice: 'Drought-resistant. Plant at onset of rains. Good for your region.', yield: '2-3 tonnes/hectare' },
        { crop: 'Cowpea', confidence: 85, advice: 'Intercrop with maize. Fixes nitrogen in soil.', yield: '1-2 tonnes/hectare' }
      ],
      'dry': [
        { crop: 'Wheat', confidence: 90, advice: 'Irrigate regularly. Best planted in November-December.', yield: '2.5-3.5 tonnes/hectare' },
        { crop: 'Tomato', confidence: 82, advice: 'Requires consistent irrigation. Use drip irrigation if possible.', yield: '15-20 tonnes/hectare' }
      ]
    },
    'south': {
      'rainy': [
        { crop: 'Cassava', confidence: 94, advice: 'Plant at start of rains. Use improved varieties like TME 419.', yield: '25-30 tonnes/hectare' },
        { crop: 'Yam', confidence: 89, advice: 'Plant March-April. Ensure mounds are well prepared.', yield: '10-15 tonnes/hectare' },
        { crop: 'Rice', confidence: 87, advice: 'Swamp rice recommended. Use NERICA varieties for upland.', yield: '3-5 tonnes/hectare' }
      ],
      'dry': [
        { crop: 'Vegetables', confidence: 80, advice: 'Lettuce, cabbage thrive with irrigation. Market demand is high.', yield: '8-12 tonnes/hectare' },
        { crop: 'Maize', confidence: 78, advice: 'Second cropping possible with irrigation.', yield: '2-3 tonnes/hectare' }
      ]
    },
    'central': {
      'rainy': [
        { crop: 'Soybean', confidence: 91, advice: 'Plant June-July. Inoculate seeds for better nitrogen fixation.', yield: '2-3 tonnes/hectare' },
        { crop: 'Groundnut', confidence: 89, advice: 'Plant at onset of rains. Good for oil extraction.', yield: '1.5-2.5 tonnes/hectare' },
        { crop: 'Maize', confidence: 86, advice: 'Early maturing varieties recommended.', yield: '3-4 tonnes/hectare' }
      ],
      'dry': [
        { crop: 'Tomato', confidence: 84, advice: 'Off-season production fetches premium prices.', yield: '12-18 tonnes/hectare' },
        { crop: 'Pepper', confidence: 81, advice: 'Greenhouse production possible.', yield: '8-10 tonnes/hectare' }
      ]
    }
  };

  const region = location && location.toLowerCase().includes('north') ? 'north' : 
                 location && location.toLowerCase().includes('south') ? 'south' : 'central';
  const seasonKey = season === 'dry' ? 'dry' : 'rainy';
  const recommendations = cropsDB[region][seasonKey] || cropsDB['central']['rainy'];

  // Save to DB
  recommendations.forEach(rec => {
    db.run(`INSERT INTO recommendations (user_id, crop, season, confidence, advice, yield_estimate) VALUES (?, ?, ?, ?, ?, ?)`,
      [user_id, rec.crop, season, rec.confidence, rec.advice, rec.yield]);
  });

  res.json({ recommendations, region, season });
});

app.get('/api/recommendations/:user_id', (req, res) => {
  db.all("SELECT * FROM recommendations WHERE user_id = ? ORDER BY created_at DESC", [req.params.user_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ============ API: WEATHER ============
app.get('/api/weather', async (req, res) => {
  const { location, lat, lon } = req.query;

  // Check cache first (1 hour)
  db.get("SELECT * FROM weather_cache WHERE location = ? AND fetched_at > datetime('now', '-1 hour')", [location], async (err, row) => {
    if (row) return res.json(JSON.parse(row.data));

    try {
      // Mock weather data for MVP (replace with real OpenWeatherMap API)
      const mockWeather = {
        location: location || 'Abuja, Nigeria',
        current: {
          temp: 28,
          humidity: 65,
          condition: 'Partly Cloudy',
          rainfall_chance: 40
        },
        forecast: [
          { day: 'Today', temp_high: 31, temp_low: 23, condition: 'Scattered Showers', rainfall_chance: 60, alert: 'Light rainfall expected. Good for planting.' },
          { day: 'Tomorrow', temp_high: 30, temp_low: 22, condition: 'Thunderstorms', rainfall_chance: 80, alert: 'Heavy rain expected. Avoid fertilizer application.' },
          { day: 'Day 3', temp_high: 32, temp_low: 24, condition: 'Sunny', rainfall_chance: 10, alert: 'Dry spell. Irrigate crops if possible.' }
        ],
        advisory: {
          planting: 'Good planting window in next 2 days before heavy rains.',
          irrigation: 'Reduce irrigation tomorrow due to expected rainfall.',
          pest: 'High humidity may increase fungal disease risk. Monitor closely.'
        }
      };

      // Real API integration (commented for MVP - add your API key to .env)
      /*
      const apiKey = process.env.WEATHER_API_KEY;
      const url = `https://api.openweathermap.org/data/2.5/forecast?q=${location},NG&appid=${apiKey}&units=metric`;
      const response = await axios.get(url);
      // Parse response...
      */

      // Cache it
      db.run("INSERT OR REPLACE INTO weather_cache (location, data) VALUES (?, ?)", 
        [location, JSON.stringify(mockWeather)]);

      res.json(mockWeather);
    } catch (error) {
      console.error('Weather fetch error:', error);
      res.status(500).json({ error: 'Weather service unavailable' });
    }
  });
});

// ============ API: NOTIFICATIONS / SMS ============
app.get('/api/notifications/:user_id', (req, res) => {
  db.all("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC", [req.params.user_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/notifications/send', requireAuth, (req, res) => {
  const { user_id, message, type, channel } = req.body;
  db.run("INSERT INTO notifications (user_id, type, message, channel, status) VALUES (?, ?, ?, ?, 'pending')",
    [user_id, type || 'general', message, channel || 'sms'],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });

      // Twilio SMS integration structure
      if (channel === 'sms') {
        // Uncomment when Twilio credentials are configured
        /*
        const twilio = require('twilio');
        const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        db.get("SELECT phone FROM users WHERE id = ?", [user_id], async (err, user) => {
          if (user) {
            await client.messages.create({
              body: message,
              from: process.env.TWILIO_PHONE_NUMBER,
              to: user.phone
            });
            db.run("UPDATE notifications SET status='sent', sent_at=CURRENT_TIMESTAMP WHERE id=?", [this.lastID]);
          }
        });
        */
        // For MVP, mark as sent immediately
        db.run("UPDATE notifications SET status='sent', sent_at=CURRENT_TIMESTAMP WHERE id=?", [this.lastID]);
      }

      res.json({ id: this.lastID, status: 'queued' });
    });
});

// Bulk SMS endpoint
app.post('/api/notifications/bulk', requireAuth, (req, res) => {
  const { message, filter_state, filter_crop } = req.body;

  let sql = "SELECT id, phone FROM users WHERE 1=1";
  const params = [];
  if (filter_state) { sql += " AND state = ?"; params.push(filter_state); }

  db.all(sql, params, (err, users) => {
    if (err) return res.status(500).json({ error: err.message });

    let sent = 0;
    users.forEach(user => {
      db.run("INSERT INTO notifications (user_id, type, message, channel, status) VALUES (?, 'bulk', ?, 'sms', 'sent')",
        [user.id, message]);
      sent++;
    });

    res.json({ queued: sent, message });
  });
});

// ============ CRON: DAILY DIGEST ============
// Runs every day at 6:00 AM
const runDailyDigest = () => {
  console.log('Running daily digest...');
  db.all("SELECT * FROM users", [], (err, users) => {
    users.forEach(user => {
      const msg = `Good morning ${user.name || 'Farmer'}! Today's weather: Check Cropora for your personalized farming advisory. Plant wisely!`;
      db.run("INSERT INTO notifications (user_id, type, message, channel, status) VALUES (?, 'daily_digest', ?, 'sms', 'pending')",
        [user.id, msg]);
    });
  });
};

cron.schedule('0 6 * * *', runDailyDigest);
// Also run on startup for testing
// runDailyDigest();

// ============ USSD / SMS INTERFACE API ============
app.post('/api/ussd', (req, res) => {
  const { phone, text } = req.body;
  const response = {
    message: '',
    options: []
  };

  if (!text || text === '') {
    response.message = 'Welcome to Cropora\n1. Get Crop Advice\n2. Weather Alert\n3. Planting Calendar\n4. Soil Health Tips';
    response.options = ['1', '2', '3', '4'];
  } else if (text === '1') {
    response.message = 'Select your region:\n1. North\n2. South\n3. Central';
  } else if (text === '2') {
    response.message = 'Weather: Rain expected tomorrow in your region. Delay fertilizer application. Reply 0 for menu.';
  } else if (text === '3') {
    response.message = 'Best planting window: Maize (May-June), Rice (March-April), Cassava (March-May). Reply 0 for menu.';
  } else if (text === '4') {
    response.message = 'Soil Tip: Add compost before planting. Test soil pH. Use crop rotation. Reply 0 for menu.';
  } else {
    response.message = 'Invalid option. Reply 0 for main menu.';
  }

  res.json(response);
});

// ============ STATS FOR ADMIN ============
app.get('/api/admin/stats', requireAuth, (req, res) => {
  const stats = {};
  db.get("SELECT COUNT(*) as count FROM users", [], (err, row) => { stats.farmers = row.count; finish(); });
  db.get("SELECT COUNT(*) as count FROM farms", [], (err, row) => { stats.farms = row.count; finish(); });
  db.get("SELECT COUNT(*) as count FROM notifications WHERE status='pending'", [], (err, row) => { stats.pending_notifications = row.count; finish(); });
  db.get("SELECT COUNT(*) as count FROM recommendations", [], (err, row) => { stats.recommendations = row.count; finish(); });

  let done = 0;
  const finish = () => {
    done++;
    if (done === 4) res.json(stats);
  };
});

// ============ START SERVER ============
app.listen(PORT, () => {
  console.log(`Cropora server running on port ${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin`);
  console.log(`App: http://localhost:${PORT}/`);
});

module.exports = app;
