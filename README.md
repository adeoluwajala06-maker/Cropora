# Cropora MVP

AI-powered crop advisory platform for Nigerian smallholder farmers.

## Features
- AI Crop Recommendations
- Weather Alerts & Forecasting
- Smart Planting Calendar
- Soil Health Advisory
- Yield Estimation
- SMS/USSD Feature Phone Support
- Multi-language: English, Yoruba, Hausa, Igbo, Pidgin
- Admin CMS (edit all text & media)

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create environment file
cp .env.example .env

# 3. Start server
npm start
```

## Deployment (Railway)
1. Push to GitHub
2. Connect Railway to your repo
3. Add environment variables in Railway dashboard
4. Deploy

## Admin Access
- URL: `/admin`
- Default: `admin` / `cropora2024`
- Change password in `.env` before production!

## API Integrations
Replace mock data in `server.js` with real API keys:
- Weather: OpenWeatherMap API
- SMS: Twilio

## Project Structure
```
cropora-mvp/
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
