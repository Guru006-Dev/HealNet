# 🌐 HealNet: The Future of Patient-Centric Clinical Intelligence

![HealNet Banner](https://raw.githubusercontent.com/VIJAYADITYARV/HealNet/main/client/public/logo-placeholder.png)

**Live Demo**: [https://healnet-henna.vercel.app](https://healnet-henna.vercel.app)

> **Credit:** This repository is based on [HealNet](https://github.com/VIJAYADITYARV/HealNet) by VIJAYADITYARV and contributors (original history preserved). The live demo above is the original project's deployment. This copy adds security hardening, tests and input validation; see the commit history.

HealNet is a premium, high-fidelity MERN application designed to bridge the gap between complex medical data and patient understanding. By leveraging advanced **Generative AI (Google Gemini)** and a state-of-the-art **Neural Surface UI**, HealNet empowers users to own their health journey with confidence, clarity, and community support.

---

## ✨ Core Pillars of HealNet

### 🧠 1. AI Intelligence Lab
The central nervous system of HealNet. It transforms raw medical complexity into actionable patient knowledge.
- **Medical ID Core**: Emergency medical profile shared through a QR code that carries a random, revocable token. The public page shows only critical fields (allergies, conditions, contact).
- **Report Intelligence**: Decipher medical jargon from uploaded lab reports into plain, supportive English.
- **Outcome Radar**: Predictive analysis of treatment success based on real-world community datasets.
- **Live Community Trends**: Real-time ticker tracking regional health alerts and treatment breakthroughs.

### 🛡️ 2. The Medical Vault (Health Profile)
A dashboard for personal health record management, protected by authentication (JWT, optional TOTP MFA).
- **Dynamic CRUD Intelligence**: Secure management of medical logs, surgeries, and prescriptions.
- **Baseline Context**: Intelligent capture of chronic history, allergies, and daily check-ins.
- **Neural Pulse**: Visualizing health trends and vitals through interactive, high-contrast charts.

### 🤝 3. Patient Perspective Network (Community)
Healing is better together. We've built a zero-noise, high-trust network.
- **Verified Journeys**: Badge-verified recovery stories that increase trust and clinical validity.
- **Anonymous Perspectives**: Share sensitive health updates with complete privacy toggles.
- **Smart DM System**: Direct messaging between users with AI-powered conversation context and suggestions. Messages are protected in transit (TLS) but are not end-to-end encrypted.

---

## 🎨 Premium Design System

HealNet features a custom **"Sapphire Night"** design language, emphasizing:
- **Glassmorphism 2.0**: High-refraction surfaces and blurred backdrop filters for depth.
- **Micro-Animations**: Purposeful feedback loops for critical health actions.
- **Clinical Typography**: Built with Inter & Outfit for maximum readability across device types.
- **Accessibility First**: High contrast ratios and responsive layouts for emergency situations.

---

## 🛠️ Technical Architecture

### **Frontend**
- **Core**: React 19 + Vite (Fast Refreshes)
- **State**: Redux Toolkit (Global Identity Management)
- **Styling**: Tailwind CSS + Custom Design Tokens
- **Vibe**: Lucide-React for high-fidelity clinical icons

### **Backend**
- **Runtime**: Node.js + Express 5 (Latest)
- **Database**: MongoDB Atlas (Scalable JSON Records)
- **Intelligence**: Google Gemini (Flash)
- **Auth**: JWT (Stateless Secure Sessions)
- **File Handling**: Multer for high-resolution medical scan uploads

---

## 🚀 Quick Start (Local Setup)

### Run everything with Docker

Needs [Docker](https://docs.docker.com/get-docker/). From the repository folder:

```bash
cp .env.example .env     # then fill in JWT_SECRET and DATA_ENCRYPTION_KEY (and GEMINI_API_KEY if you have one)
docker compose up --build
```

Open http://localhost:8080. This starts MongoDB, the server, the AI service and the website. The first start takes several minutes: the AI service downloads about 3 GB of packages and models. Data is kept in Docker volumes between restarts.

To add experiences that were in the database before the AI service ran to its search index:

```bash
docker compose exec server npx tsx scripts/index-experiences.ts
```

Hospitals are listed automatically from shared experiences, and names that differ only in case or spacing are filed together. On a database with experiences saved before this, run once:

```bash
docker compose exec server npx tsx scripts/sync-hospital-names.ts
```

### Or run each part yourself

### 1. Prerequisites
- Node.js (v18+)
- MongoDB connection string
- Google Gemini API Key

### 2. Installations
```bash
# Clone the repository
git clone https://github.com/VIJAYADITYARV/HealNet.git

# Install Server Dependencies
cd server
npm install

# Install Client Dependencies
cd ../client
npm install
```

### 3. Environment Config
Create a `.env` in the `server` folder:
```env
MONGO_URI=your_mongodb_uri
JWT_SECRET=your_ultra_secure_secret
DATA_ENCRYPTION_KEY=base64_32_byte_key   # node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
GEMINI_API_KEY=your_google_ai_key
AI_SERVICE_URL=http://localhost:8000   # optional, this is the default
PORT=5000
```

Health profiles, health logs and private messages are encrypted in the database with `DATA_ENCRYPTION_KEY`. Back this key up: if it is lost or changed, that data can't be read. If you are upgrading a database that already has data, run `npx tsx scripts/encrypt-existing-data.ts` once from `server/`.

### 4. Run Development
```bash
# Terminal 1 (Server)
cd server
npm run dev

# Terminal 2 (Client)
cd client
npm run dev

# Terminal 3 (AI service, optional: voice input and symptom search by meaning)
# Needs Python 3.10+ and ffmpeg
cd ai_service
pip install -r requirements.txt
python main.py
```

The AI service saves its search index to `ai_service/data/index.npz`. Set `AI_INDEX_FILE` to keep it somewhere else, such as a mounted volume.

The symptom checker uses that index to find experiences with a similar meaning, and falls back to keyword search when the AI service is off. New, edited and deleted experiences update the index on their own. To add the ones already in your database, or after importing data, run this from `server/` with the AI service running:

```bash
npx tsx scripts/index-experiences.ts
```

### 5. Run the tests
From the repository folder:

```bash
(cd server && npm test)               # API tests, using an in-memory MongoDB
(cd client && npm test)               # page and state tests
(cd ai_service && python -m pytest)   # AI service tests
```

CI runs all of these, plus lint and a Docker build, on every pull request.

---

## 📄 License & Credits

Built with ❤️ by **Vijayaditya RV** as a vision for the next generation of patient-centric design.

Distributed under the MIT License. See `LICENSE` for more information.
