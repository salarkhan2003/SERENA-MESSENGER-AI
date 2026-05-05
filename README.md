# 🌌 Serena Messenger

![Serena Banner](https://raw.githubusercontent.com/psalarkhan09/serena-messenger/main/assets/banner.png)

> **Next-Generation Real-time Messaging**
> A premium, high-fidelity messenger built with React Native (Expo), Node.js, Supabase, and Firebase. Designed for speed, security, and a stunning user experience.

---

## ✨ Key Features

- 📱 **Dual Authentication**: Sign up with **Phone + OTP** or **Email + Password**. Choose your preferred method or skip and sign in later.
- 🚶 **Guest Mode**: Skip onboarding and authentication to explore the app instantly. Sign in whenever you're ready from your profile.
- ⚡ **Real-time Messaging**: Instant message delivery and typing indicators via Firebase Realtime Database and Socket.io.
- 🤖 **Serena AI**: Integrated intelligent assistant to help you with anything, directly inside your chat list.
- 📞 **HD Quality Calls**: Crystal-clear voice and video calling integration.
- 🎨 **Premium Aesthetics**: A stunning dark-mode first design with glassmorphism, dynamic gradients, and fluid Reanimated 3 animations.
- 🔔 **Push Notifications**: Stay connected with reliable push alerts via Expo and Firebase Cloud Messaging.
- 🛡️ **Secure Infrastructure**: Enterprise-grade security with Supabase service-role protection, Row Level Security (RLS) policies, and Cloudinary media management.

---

## 🛠️ Tech Stack

### Frontend (Mobile App)
- **Framework**: [Expo SDK 54](https://expo.dev/) / React Native
- **Language**: TypeScript
- **State Management**: Zustand
- **Animations**: Reanimated 3
- **Navigation**: Expo Router (File-based)

### Backend (Nexus Server)
- **Runtime**: Node.js / Express
- **Identity & Auth**: [Supabase Auth](https://supabase.com/auth)
- **Database**: [Supabase PostgreSQL](https://supabase.com/database)
- **Media**: [Cloudinary](https://cloudinary.com/)
- **Email**: Nodemailer (SMTP/Gmail)
- **SMS**: otp.dev API
- **Real-time**: Firebase Realtime Database

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Expo Go (for development)
- EAS CLI (`npm install -g eas-cli`)
- A Supabase Project
- A Firebase Project

### Installation & Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/psalarkhan09/serena-messenger.git
   cd serena-messenger
   ```

2. **Setup Backend**
   ```bash
   cd nexus-backend
   npm install
   # Create a .env file with your credentials (see .env.example)
   # Important Env variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SMTP_PASS, CLOUDINARY_URL
   npm run dev
   ```

3. **Setup Mobile App**
   ```bash
   cd nexus-mobile
   npm install
   # Configure your API endpoint in src/constants/api.ts
   npx expo start
   ```

4. **Initialize Database**
   In your **Supabase SQL Editor**, execute the following files in order:
   - Run `supabase_schema.sql` to setup the base tables and structures.
   - Run `supabase_fix.sql` to apply critical patches for authentication, column name casing, and RLS policies. This step is **mandatory** for new users to register successfully.

---

## 🏗️ Production Build

To generate a production APK using EAS, ensure all your environment variables are correctly set up and then run:

```bash
cd nexus-mobile
eas build -p android --profile production
```

Make sure the required dependencies are compatible with Expo SDK 54 (such as `react` v19.1.0 and `react-dom` matching versions) before building.

---

## 📄 License
Distributed under the MIT License. See `LICENSE` for more information.

---

## 🤝 Contact
P. Salar Khan - [@psalarkhan09](https://github.com/psalarkhan09)

*Built with ❤️ by the Serena Team*
