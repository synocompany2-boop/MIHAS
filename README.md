# MIHAS — Heritage in Every Thread

Complete production-ready full-stack e-commerce website and business automation suite for MIHAS (Men's Clothing & Fashion, Bangladesh).

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment template and configure secrets:
   ```bash
   cp .env.example .env
   ```
   - Set `SESSION_SECRET` (random 32+ character string)
   - Optionally set `ADMIN_PASSCODE` or claim Super Admin at `/admin` on first run
   - Add payment (`BKASH_*`, `NAGAD_*`, `SSLCOMMERZ_*`), courier (`PATHAO_*`, `STEADFAST_*`), and `SMS_*` / `WHATSAPP_*` credentials when activating live gateways
3. Run development server (port 3000):
   ```bash
   npm run dev
   ```
4. Build & start for production:
   ```bash
   npm run build
   npm start
   ```
