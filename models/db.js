const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'seedorra.db');
const db = new sqlite3.Database(DB_PATH);

function initDB() {
  db.serialize(() => {
    // Users table (farmers) - now with password and profile_photo
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      name TEXT,
      password TEXT,
      location TEXT,
      state TEXT,
      lga TEXT,
      language TEXT DEFAULT 'en',
      farm_size REAL,
      soil_type TEXT,
      profile_photo TEXT,
      notification_channel TEXT DEFAULT 'sms',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Admin table
    db.run(`CREATE TABLE IF NOT EXISTS admin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Farms table
    db.run(`CREATE TABLE IF NOT EXISTS farms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      crop_type TEXT NOT NULL,
      farm_size REAL,
      soil_type TEXT,
      planting_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    // Content table (CMS)
    db.run(`CREATE TABLE IF NOT EXISTS content (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section TEXT NOT NULL,
      key TEXT NOT NULL,
      text_en TEXT,
      text_yo TEXT,
      text_ha TEXT,
      text_ig TEXT,
      text_pg TEXT,
      media_url TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Media table
    db.run(`CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT,
      path TEXT NOT NULL,
      section TEXT DEFAULT 'general',
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Weather cache
    db.run(`CREATE TABLE IF NOT EXISTS weather_cache (
      location TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      fetched_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Notifications
    db.run(`CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      type TEXT,
      message TEXT NOT NULL,
      channel TEXT DEFAULT 'sms',
      status TEXT DEFAULT 'pending',
      sent_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Recommendations
    db.run(`CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      crop TEXT NOT NULL,
      season TEXT,
      confidence INTEGER,
      advice TEXT,
      yield_estimate TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Diagnosis history
    db.run(`CREATE TABLE IF NOT EXISTS diagnosis_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      image_path TEXT,
      crop_type TEXT,
      diagnosis TEXT,
      confidence REAL,
      treatment TEXT,
      severity TEXT,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // App settings (theme, logo, API keys)
    db.run(`CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // News items
    db.run(`CREATE TABLE IF NOT EXISTS news (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT,
      image_url TEXT,
      source TEXT,
      published_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Price data (commodity prices)
    db.run(`CREATE TABLE IF NOT EXISTS prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commodity TEXT NOT NULL,
      region TEXT,
      price REAL,
      unit TEXT,
      market TEXT,
      date TEXT,
      fetched_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Insert default admin if not exists
    db.get("SELECT * FROM admin WHERE username = 'admin'", [], (err, row) => {
      if (!row) {
        const hash = bcrypt.hashSync('seedorra2024', 10);
        db.run("INSERT INTO admin (username, password) VALUES (?, ?)", ['admin', hash]);
      }
    });

    // Insert default app settings
    const defaults = [
      ['theme_primary', '#4CAF50'],
      ['theme_bg_light', '#F5F5F0'],
      ['theme_bg_dark', '#121212'],
      ['theme_mode', 'light'],
      ['logo_path', '/uploads/logo.png'],
      ['onboarding_img_0', 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=800'],
      ['onboarding_img_1', 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800'],
      ['onboarding_img_2', 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=800'],
      ['onboarding_img_3', 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800'],
      ['nimet_api_key', ''],
      ['plantid_api_key', ''],
      ['whatsapp_enabled', 'false']
    ];
    defaults.forEach(([k, v]) => {
      db.run("INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)", [k, v]);
    });

    // Insert default content
    const contentDefaults = [
      ['onboarding', 'slide0_title', 'Ask Seedorra', 'Béèrè Seedorra', 'Tambaya Seedorra', 'Jụọ Seedorra', 'Ask Seedorra'],
      ['onboarding', 'slide0_desc', 'Receive personalized growing advice from our specialized agronomy AI', 'Gba ìmọ̀ràn ìdígbòyé tó jẹ mímu látọwọ́ AI àgbẹ̀ wa', 'Samu shawarwari na musamman daga AI noma mu', 'Nata ndụmọdụ mkpakọrịtaụka sitere na AI anyị', 'Receive personalized farming advice from our AI agronomist'],
      ['onboarding', 'slide1_title', 'Take a Photo', 'Ya àwòrán kan', 'Taimaka da hoto', 'Were foto', 'Take Photo'],
      ['onboarding', 'slide1_desc', 'Receive instant identifications and treatment suggestions', 'Gba ìdánimọ̀ àti ìmọ̀ràn ìtọ́jú lẹ́sẹ̀kẹsẹ̀', 'Samu gano da shawarwari na magani nan take', 'Nata nchọpụta na ndụmọdụ ọgwụgwọ ozugbo', 'Get instant diagnosis and treatment suggestions'],
      ['onboarding', 'slide2_title', 'Get Reminders', 'Gba ìránlọwọ́', 'Samu tunatar', 'Nata ncheta', 'Get Reminders'],
      ['onboarding', 'slide2_desc', 'Get timely reminders for watering, fertilizing, and other essential plant care tasks', 'Gba ìránlọwọ́ fún omi, àfikún jíjẹ, àti iṣẹ́ ìtọ́jú ewé mìíràn', 'Samu tunatarwa don ruwa, zuba abinci, da sauran ayyukan kula da shuka', 'Nata ncheta maka mmiri, nri, na ọrụ ndị ọzọ dị mkpa maka nlekota osisi', 'Receive timely alerts for watering, fertilizing, and crop care'],
      ['onboarding', 'slide3_title', 'Predict Problems', 'Sọ àwọn ìṣòro', 'Fadakar da matsaloli', 'Kọwaa nsogbu', 'Predict Problems'],
      ['onboarding', 'slide3_desc', 'Receive alerts and apply preventative measures before crops are affected', 'Gba àlàáti àti ṣe àwọn ìgbésẹ̀ ìdábòbò kí àwọn ọ̀gẹ̀ẹ́gẹ̀ẹ́ tó lè jẹ́ nípa', 'Samu faɗakarwa kafin shukar ɗanɗano', 'Nata ịdọ aka ná ntị ma mee ihe ihe gbochie tupu nri ahụ metụta', 'Get early warnings and prevent crop damage before e happen']
    ];
    contentDefaults.forEach(c => {
      db.run(`INSERT OR IGNORE INTO content (section, key, text_en, text_yo, text_ha, text_ig, text_pg) VALUES (?, ?, ?, ?, ?, ?, ?)`, c);
    });

    // Insert sample news
    const newsDefaults = [
      ['New Maize Variety Boosts Yield by 40%', 'Scientists at IITA have developed a drought-resistant maize variety that increases yield by up to 40% in northern Nigeria.', 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?w=600', 'IITA News'],
      ['Rainfall Alert: Heavy Rains Expected in South', 'NiMET predicts above-average rainfall in the southern region over the next two weeks. Farmers advised to prepare drainage.', 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?w=600', 'NiMET'],
      ['Government Launches Fertilizer Subsidy Program', 'The Federal Government has announced a 50% subsidy on NPK fertilizer for registered smallholder farmers nationwide.', 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=600', 'FMARD']
    ];
    newsDefaults.forEach(n => {
      db.run("INSERT OR IGNORE INTO news (title, content, image_url, source) VALUES (?, ?, ?, ?)", n);
    });
  });
}

module.exports = { db, initDB };
