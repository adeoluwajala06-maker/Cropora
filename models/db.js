const sqlite3 = require('sqlite3').verbose();
const path = require('path');
require('dotenv').config();

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'database.sqlite');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) console.error('Database connection failed:', err);
  else console.log('Connected to SQLite database');
});

// Initialize tables
const initDB = () => {
  db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      name TEXT,
      location TEXT,
      state TEXT,
      lga TEXT,
      language TEXT DEFAULT 'en',
      farm_size TEXT,
      soil_type TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Farms table
    db.run(`CREATE TABLE IF NOT EXISTS farms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      crop_type TEXT,
      farm_size REAL,
      soil_type TEXT,
      planting_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    // Content management table (for admin CMS)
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
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(section, key)
    )`);

    // Media uploads
    db.run(`CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT,
      path TEXT NOT NULL,
      section TEXT,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Weather cache
    db.run(`CREATE TABLE IF NOT EXISTS weather_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location TEXT NOT NULL,
      data TEXT,
      fetched_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Notifications / SMS queue
    db.run(`CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      type TEXT,
      message TEXT,
      channel TEXT DEFAULT 'sms',
      status TEXT DEFAULT 'pending',
      sent_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    // AI Recommendations
    db.run(`CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      crop TEXT,
      season TEXT,
      confidence INTEGER,
      advice TEXT,
      yield_estimate TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    // Admin user
    db.run(`CREATE TABLE IF NOT EXISTS admin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Insert default admin if not exists
    db.get("SELECT * FROM admin WHERE username = ?", [process.env.ADMIN_USERNAME || 'admin'], (err, row) => {
      if (!row) {
        const bcrypt = require('bcryptjs');
        const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'cropora2024', 10);
        db.run("INSERT INTO admin (username, password) VALUES (?, ?)", 
          [process.env.ADMIN_USERNAME || 'admin', hash]);
      }
    });

    // Insert default content
    const defaultContent = [
      ['hero', 'title', 'Welcome to Cropora', 'Kaabo si Cropora', 'Barka da zuwa Cropora', 'Nnọọ na Cropora', 'Welcome to Cropora'],
      ['hero', 'subtitle', 'Your AI-powered agronomy assistant', 'Olùrànlọwọ rẹ ti a fi agbara AI ṣe', 'Mai taimakon noma na mai amfani da AI', 'Onye enyemaka gị na-akwado site na AI', 'Your AI-powered agronomy assistant'],
      ['onboarding', 'slide1_title', 'Ask Cropora', 'Béèrè Cropora', 'Tambaya Cropora', 'Jụọ Cropora', 'Ask Cropora'],
      ['onboarding', 'slide1_desc', 'Receive personalized growing advice from our specialized agronomy AI', 'Gba ìmọ̀ràn ìdígbòyé tó jẹ mímu látọwọ́ AI àgbẹ̀ wa', 'Samu shawarwari na musamman daga AI noma mu', 'Nata ndụmọdụ mkpakọrịtaụka sitere na AI anyị', 'Receive personalized growing advice from our specialized agronomy AI'],
      ['onboarding', 'slide2_title', 'Take a Photo', 'Ya àwòrán kan', 'Taimaka da hoto', 'Were foto', 'Take a Photo'],
      ['onboarding', 'slide2_desc', 'Receive instant identifications and treatment suggestions', 'Gba ìdánimọ̀ àti ìmọ̀ràn ìtọ́jú lẹ́sẹ̀kẹsẹ̀', 'Samu gano da shawarwari na magani nan take', 'Nata nchọpụta na ndụmọdụ ọgwụgwọ ozugbo', 'Receive instant identifications and treatment suggestions'],
      ['onboarding', 'slide3_title', 'Get Reminders', 'Gba ìránlọwọ́', 'Samu tunatar', 'Nata ncheta', 'Get Reminders'],
      ['onboarding', 'slide3_desc', 'Get timely reminders for watering, fertilizing, and other essential plant care tasks', 'Gba ìránlọwọ́ fún omi, àfikún jíjẹ, àti iṣẹ́ ìtọ́jú ewé mìíràn', 'Samu tunatarwa don ruwa, zuba abinci, da sauran ayyukan kula da shuka', 'Nata ncheta maka mmiri, nri, na ọrụ ndị ọzọ dị mkpa maka nlekota osisi', 'Get timely reminders for watering, fertilizing, and other essential plant care tasks'],
      ['onboarding', 'slide4_title', 'Predict Problems', 'Sọ àwọn ìṣòro', 'Fadakar da matsaloli', 'Kọwaa nsogbu', 'Predict Problems'],
      ['onboarding', 'slide4_desc', 'Receive alerts and apply preventative measures before crops are affected', 'Gba àlàáti àti ṣe àwọn ìgbésẹ̀ ìdábòbò kí àwọn ọ̀gẹ̀ẹ́gẹ̀ẹ́ tó lè jẹ́ nípa', 'Samu faɗakarwa kafin shukar ɗanɗano', 'Nata ịdọ aka ná ntị ma mee ihe ihe gbochie tupu nri ahụ metụta', 'Receive alerts and apply preventative measures before crops are affected'],
      ['dashboard', 'health_check_title', 'Health Check', 'Ìwò Ìlera', 'Duba Lafiya', 'Nlele Ahụike', 'Health Check'],
      ['dashboard', 'health_check_desc', 'Receive instant identifications and treatment suggestions', 'Gba ìdánimọ̀ àti ìmọ̀ràn ìtọ́jú', 'Samu gano da shawarwari na magani', 'Nata nchọpụta na ndụmọdụ ọgwụgwọ', 'Receive instant identifications and treatment suggestions'],
      ['dashboard', 'no_plants_title', 'No Crops Yet', 'Kò sí irúgbìn', 'Babu shukar tukuna', 'Nri adịghị', 'No Crops Yet'],
      ['dashboard', 'no_plants_desc', 'Add crops to activate alerts, forecasts, reminders, and more', 'Fi irúgbìn kún un láti mu àwọn àlàáti, àsọtẹ́lẹ̀, ìránlọwọ́, àti bẹ́ẹ̀ lọ ṣiṣẹ́', 'Ƙara shukar don kunna faɗakarwa, hasashen yanayi, tunatarwa, da sauransu', 'Tinye nri iji mee ka ịdọ aka ná ntị, ịkọ akụkọ ihu igwe, ncheta, na ndị ọzọ', 'Add crops to activate alerts, forecasts, reminders, and more']
    ];

    defaultContent.forEach(([section, key, en, yo, ha, ig, pg]) => {
      db.run(`INSERT OR IGNORE INTO content (section, key, text_en, text_yo, text_ha, text_ig, text_pg) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [section, key, en, yo, ha, ig, pg]);
    });
  });
};

module.exports = { db, initDB };
