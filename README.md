# 📍 NAADU (நாடு)

### *A Hyper-Localized Live Exploration Game inspired by Pokémon GO.*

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

# 🚧 Development Challenges

Building a real-world exploration platform involved solving several engineering challenges, including continuous GPS tracking, background permissions, live synchronization, state management, and maintaining smooth performance during frequent location updates.

The final architecture prioritizes responsiveness, scalability, and efficient resource usage while keeping the gameplay experience seamless.

---

# 💡 Vision

NAADU explores the idea of turning ordinary neighborhoods into interactive playgrounds where movement itself becomes rewarding. Rather than creating a fictional world, it encourages players to rediscover the places they already live in.

---
