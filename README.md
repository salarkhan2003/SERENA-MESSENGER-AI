# 🌌 Serena Messenger

![Serena Banner](https://raw.githubusercontent.com/psalarkhan09/serena-messenger/main/assets/banner.png)

> **Next-Generation Real-time Messaging**
> A premium, high-fidelity messenger built with React Native (Expo), Supabase, and Firebase. Designed for speed, security, and a stunning user experience.

---

## ✨ Key Features

- 📱 **Cross-Platform**: Seamless performance on Android and iOS.
- ⚡ **Real-time Messaging**: Instant message delivery via Firebase Realtime Database.
- 🛡️ **Advanced Auth**: Secure OTP-based authentication powered by Supabase Auth.
- ☁️ **Cloud Storage**: High-performance media sharing using Supabase Storage.
- 🤖 **Serena AI**: Integrated intelligent assistant powered by Groq (LLaMA 3.1).
- 🎨 **Premium UI**: Dark-mode first design with glassmorphism, dynamic gradients, and SVG iconography.
- 🔔 **Smart Notifications**: Push alerts via Firebase Cloud Messaging & Expo.
- 📞 **High-Quality Calls**: Voice and Video calling integration.
- 📸 **Stories**: ephemeral status updates with rich media support.

---

## 🛠️ Tech Stack

### Frontend (Mobile App)
- **Framework**: [Expo SDK 54](https://expo.dev/) / React Native
- **Language**: TypeScript
- **State Management**: Zustand
- **Animations**: Reanimated 3
- **Navigation**: Expo Router (File-based)
- **Icons**: Custom SVG Path components

### Backend & Infrastructure
- **Identity & Auth**: [Supabase Auth](https://supabase.com/auth)
- **Database**: [Supabase PostgreSQL](https://supabase.com/database)
- **Real-time Engine**: [Firebase Realtime Database](https://firebase.google.com/products/realtime-database)
- **File Storage**: [Supabase Storage](https://supabase.com/storage)
- **Push Notifications**: [Firebase Cloud Messaging](https://firebase.google.com/products/cloud-messaging)
- **AI Core**: [Groq Cloud API](https://groq.com/)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Expo GO (for development)
- EAS CLI (`npm install -g eas-cli`)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/psalarkhan09/serena-messenger.git
   cd serena-messenger
   ```

2. **Setup Mobile App**
   ```bash
   cd nexus-mobile
   npm install
   ```

3. **Configure Environment Variables**
   Create a `.env` in the root:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   EXPO_PUBLIC_FIREBASE_API_KEY=your_firebase_key
   ```

4. **Start Development**
   ```bash
   npx expo start
   ```

---

## 🏗️ Building for Production

To generate a production APK/IPA using EAS:

```bash
# Link to your Expo account
eas init

# Run the build
eas build --platform android --profile production
```

---

## 📄 License
Distributed under the MIT License. See `LICENSE` for more information.

---

## 🤝 Contact
P. Salar Khan - [@psalarkhan09](https://github.com/psalarkhan09)

Project Link: [https://github.com/psalarkhan09/serena-messenger](https://github.com/psalarkhan09/serena-messenger)

---
*Built with ❤️ by the Serena Team*
