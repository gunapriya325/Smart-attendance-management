const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
require('dotenv').config();

// Connect to Database
connectDB();

// ── Startup migration: drop stale indexes ──────────────────────
// Removes the old "email_1" unique index that was present in older
// versions of the schema. Without this, sign-ups fail with a false
// "Already Registered" error because MongoDB treats all null emails
// as duplicates under the old unique constraint.
mongoose.connection.once('open', async () => {
  try {
    const userCol = mongoose.connection.collection('users');
    const indexes = await userCol.indexes();
    const emailIdx = indexes.find((i) => i.key && i.key.email !== undefined);
    if (emailIdx) {
      await userCol.dropIndex('email_1');
      console.log('[Migration] Dropped stale email_1 unique index from users collection.');
    }
  } catch (e) {
    // Index may not exist — that's fine
  }
});

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Static Uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes mapping
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/faculty', require('./routes/faculty'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/institution', require('./routes/institution'));
app.use('/api/reports', require('./routes/reports'));

// Root Endpoint
app.get('/', (req, res) => {
  res.send('AVC Attendance Management API is running...');
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
