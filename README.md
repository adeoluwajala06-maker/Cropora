# Seedorra MVP

AI-powered crop advisory platform for Nigerian smallholder farmers.

## Features
- AI Crop Recommendations
- Weather Alerts & Forecasting (NiMET + OpenWeatherMap)
- Smart Planting Calendar
- Soil Health Advisory
- Yield Estimation
- AI Crop Health Diagnosis (Plant.id integration)
- SMS/USSD Feature Phone Support
- WhatsApp Bot Notifications
- Multi-language: English, Yoruba, Hausa, Igbo, Pidgin
- Admin CMS (edit all text, media, theme, API keys)
- Live Market Prices (commodity.ng scraping)
- Light/Dark Theme
- News Carousel

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create environment file
cp .env.example .env

# 3. Start server
npm start
```

## Admin Access
- URL: `/admin`
- Default: `admin` / `seedorra2024`
- Change password in admin settings panel

## API Integrations
Configure in Admin → Settings:
- **NiMET API Key**: For live Nigerian weather data
- **Plant.id API Key**: For real AI crop diagnosis (10 free/month)
- **OpenWeatherMap API Key**: Weather fallback

## Deployment (Railway)
1. Push to GitHub
2. Connect Railway to your repo
3. Add environment variables in Railway dashboard
4. Deploy

## Project Structure
```
seedorra-mvp/
- server.js          # Express backend
- models/
  - db.js           # SQLite database
- public/
  - css/style.css
  - js/
    - main.js
    - admin.js
    - lang.js
  - uploads/
  - manifest.json
- views/
  - index.html      # Welcome & onboarding
  - dashboard.html  # Main app
  - sms-interface.html
  - admin/
    - login.html
    - dashboard.html
- package.json
- .env.example
- README.md
```
