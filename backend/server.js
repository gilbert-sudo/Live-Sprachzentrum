const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();

const connectDB = require('./config/db');
const socketHandler = require('./sockets/socketHandler');

const app = express();
const server = http.createServer(app);

const path = require('path');
const { createRouteHandler } = require('uploadthing/express');
const { uploadRouter } = require('./uploadthingRouter');

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : '*';

const corsOptions = {
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  credentials: true
};

app.use(cors(corsOptions));

// Healthcheck endpoints for Docker & Oracle Cloud monitoring
const healthHandler = (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'live-sprachzentrum-api',
    timestamp: new Date().toISOString()
  });
};
app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// UploadThing route MUST be before express.json() - the raw body is needed
// for HMAC signature verification on dev-stream callbacks
app.use('/api/uploadthing', createRouteHandler({
  router: uploadRouter
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database Connection
connectDB();

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
  }
});

// Socket.io logic
socketHandler(io);

// Routes
const authRoutes = require('./routes/authRoutes');
const classroomRoutes = require('./routes/classroomRoutes');
const userRoutes = require('./routes/userRoutes');
const jitsiRoutes = require('./routes/jitsiRoutes');
const libraryRoutes = require('./routes/libraryRoutes');
const homeworkRoutes = require('./routes/homeworkRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const studentRoutes = require('./routes/studentRoutes');
const levelTestRoutes = require('./routes/levelTestRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/classrooms', classroomRoutes);
app.use('/api/users', userRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/jitsi', jitsiRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/homework', homeworkRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/level-tests', levelTestRoutes);

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
