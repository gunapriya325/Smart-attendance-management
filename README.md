# AVC College of Engineering — Attendance Management System

A **full-stack enterprise ERP** built with Angular 21 + Node.js + Express + MongoDB + JWT.

---

## 🚀 Quick Start (One-Click)

> **Prerequisites**: Node.js v18+, MongoDB running on localhost:27017

```
Double-click   →   START.bat
```

The script automatically:
1. Installs all npm packages (Backend + Frontend)
2. Seeds the database with demo users
3. Starts Backend on `http://localhost:5000`
4. Starts Frontend on `http://localhost:4200` (auto-opens browser)

---

## 🔐 Demo Login Accounts

| Role        | Email                   | Password      |
|-------------|-------------------------|---------------|
| Student     | `student@avc.edu`       | `password123` |
| Faculty     | `faculty@avc.edu`       | `password123` |
| Admin       | `admin@avc.edu`         | `password123` |
| Institution | `institution@avc.edu`   | `password123` |

---

## 📁 Project Structure

```
Smart-attendance-management/
├── START.bat                    ← One-click launcher
├── STOP.bat                     ← Stop all servers
│
├── Backend/                     ← Node.js + Express REST API
│   ├── .env                     ← JWT_SECRET, MONGODB_URI
│   ├── server.js                ← Express entry (Port 5000)
│   ├── seed.js                  ← DB seeder with demo data
│   ├── config/db.js             ← MongoDB connection
│   ├── middleware/
│   │   ├── auth.js              ← JWT protect + role authorize
│   │   └── upload.js            ← Multer file upload (5MB)
│   ├── models/
│   │   ├── User.js              ← bcrypt-hashed passwords
│   │   ├── StudentProfile.js    ← year, section, attendance%
│   │   ├── FacultyProfile.js    ← assignedClasses[]
│   │   ├── Attendance.js        ← date/class/period/student/status
│   │   ├── LeaveRequest.js      ← leave applications
│   │   ├── ODRequest.js         ← On-Duty requests
│   │   └── AuditLog.js          ← attendance change history
│   ├── routes/
│   │   ├── auth.js              ← /api/auth (login, signup, me)
│   │   ├── student.js           ← /api/student
│   │   ├── faculty.js           ← /api/faculty
│   │   ├── admin.js             ← /api/admin
│   │   ├── institution.js       ← /api/institution
│   │   └── reports.js           ← /api/reports (Excel/PDF/CSV)
│   └── uploads/                 ← ID cards and leave documents
│
└── Frontend/                    ← Angular 21 SPA
    └── src/app/
        ├── animations/          ← Route & UI animations
        ├── guards/              ← Role-based route guard
        ├── interceptors/        ← JWT Bearer auto-injection
        ├── models/              ← TypeScript interfaces
        ├── services/            ← 7 Angular services
        └── components/
            ├── home/            ← Landing page
            ├── login/           ← JWT login + role redirect
            ├── signup/          ← Registration + ID upload
            ├── student-dashboard/
            ├── faculty-dashboard/
            ├── admin-dashboard/
            ├── institution-dashboard/
            └── not-found/       ← 404 page
```

---

## ✨ Key Features

| Feature | Details |
|---------|---------|
| JWT Auth | 30-day tokens, auto-injected by interceptor |
| Role Guard | Student / Faculty / Admin / Institution routing |
| Attendance Register | 8-period grid per class per day |
| Lab Mode | Auto-fills next consecutive period |
| Timing Lock | Editable only within 5-min period windows |
| Bypass Toggle | Demo mode to disable time restrictions |
| Leave Inform | Upload Medical/OD document, instant notify |
| OD Approval | Admin approves → all 8 periods → "OD" status |
| Audit Log | Every attendance change tracked with reason |
| Reports | Download Excel / PDF / CSV per class |
| Glassmorphism | Blur + gradient cards, premium Blue & White |
| Dark Mode | System preference + localStorage sync |
| Mobile Responsive | Sidebar collapses on tablet/mobile |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Angular 21 (Standalone Components) |
| Styling | Vanilla CSS + Glassmorphism |
| Backend | Node.js + Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT + bcryptjs |
| File Upload | Multer (5MB limit) |
| Reports | xlsx + pdfkit |
| Fonts | Google Fonts Inter |
