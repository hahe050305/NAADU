# 📍 NAADU (நாடு)

### *A Hyper-Localized Live Exploration Game inspired by Pokémon GO.*



# 🎮 NAADU Gameplay 

https://github.com/user-attachments/assets/fe2307b9-c44b-4779-8a9a-3f77014e6a69

---

**NAADU** transforms everyday streets into an interactive game world. Instead of chasing fictional creatures, players explore **real-world locations**, discover collectibles called **Oli**, compete with nearby players, and climb live leaderboards simply by walking around their city.

Built with **React Native (Expo)**, **Supabase**, **PostGIS**, and **OpenStreetMap**, NAADU focuses on delivering a lightweight, scalable, and real-time location gaming experience.

---

# 🚀 The Unique Selling Point (USP)

### **"The Street Becomes the Game."**

Most location-based applications stop at showing your position on a map.

NAADU makes **your physical movement the gameplay itself.**

Every nearby landmark becomes a potential discovery zone where players can collect Oli, earn points, and compete with friends—all by exploring the real world.

---

# ⚙️ Engineering Decisions

The architecture was designed to reduce unnecessary client-side computation while keeping the application responsive during continuous GPS tracking.

| Decision | Why It Was Chosen | Benefit |
|----------|-------------------|---------|
| **OpenStreetMap** | Open-source & customizable | No API billing and full control over map rendering |
| **Supabase Realtime** | Native live synchronization | Eliminates polling and custom WebSocket infrastructure |
| **PostGIS** | Spatial database extension | Efficient geolocation and radius queries using spatial indexing |
| **Expo + React Native** | Single cross-platform codebase | Faster development with native device capabilities |
| **React Context** | Centralized state management | Reduces duplicated state and unnecessary re-renders |

---

# 📈 Architecture Improvements

Compared to a conventional location-tracking architecture, NAADU minimizes unnecessary processing by shifting spatial computation closer to the database.

| Conventional Approach | **NAADU Architecture** |
|-----------------------|------------------------|
| Manual client-side distance calculations | Native PostGIS spatial queries |
| Repeated REST polling | Live Supabase Realtime synchronization |
| Multiple isolated screen states | Shared Context-based state management |
| Proprietary map APIs | Lightweight OpenStreetMap integration |
| Separate Android & iOS development | Single React Native codebase |

---

# ✨ Core Features

### 📍 Live GPS Exploration

Explore nearby locations through continuous location tracking.

### 🎁 Oli Discovery System

Collect hidden Oli by physically visiting exploration zones.

### 🏆 Live Leaderboards

Compete with nearby players based on exploration progress.

### 📡 Real-Time Synchronization

Player progress is synchronized instantly using Supabase Realtime.

### 🗺️ Interactive OpenStreetMap

A lightweight and customizable mapping experience optimized for exploration.

---

# 🛠️ Technology Stack

| Technology | Purpose |
|------------|---------|
| **React Native** | Cross-platform mobile development |
| **Expo Router** | File-based navigation |
| **TypeScript** | Type-safe application development |
| **Supabase** | Authentication, Database & Realtime |
| **PostgreSQL** | Persistent relational storage |
| **PostGIS** | High-performance geospatial queries |
| **OpenStreetMap** | Open-source map rendering |

---

## 🧩 Challenges Faced & Learnings

Building NAADU involved solving several real-world challenges across mobile development, location tracking, and deployment.

### 🔧 Environment & Dependency Management
- Migrated across Node.js and Expo SDK versions to maintain compatibility.
- Resolved multiple package conflicts involving React Native, Expo modules, and native dependencies.
- Learned the importance of maintaining a stable ecosystem between framework versions for a smoother testing.

### 🗺️ Maps & Location System
- Faced many rendering issues with native map libraries across Expo Go, debugging everytime made me confident to solve the issues myself.
- Replaced unstable dependencies with a lightweight custom map approach, (Open Street Maps, Leaflet Maps)
- Improved GPS reliability by filtering location drift, validating movement speed, and preventing false Oli claims and false initial GPS co-ordinate data's.

### 📱 Mobile UI & Architecture
- Fixed cross-platform UI issues such as safe-area handling, responsive layouts, and Android rendering differences, that led to crash many times during the testing phase.
- Refactored navigation structure and improved TypeScript safety as the application scaled.

### 💾 State Management & Data Reliability
- Resolved issues with progress persistence, duplicate states, and demo data.
- Centralized user progress tracking to ensure accurate Oli collection and zone statistics.

**Key Takeaway:**  
NAADU's development journey involved **continuous debugging, testing, and architectural improvements** — transforming initial prototypes into a **stable location-based exploration experience**.

---
