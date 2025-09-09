import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import { rateLimit } from 'express-rate-limit';

// Importar rutas
import authRoutes from './routes/auth';
import eventRoutes from './routes/events';
import mediaRoutes from './routes/media';
import userRoutes from './routes/users';
import uploadRoutes from './routes/upload';
import publicRoutes from './routes/public';
import subscriptionRoutes from './routes/subscriptions';
import webhookRoutes from './routes/webhooks';

// Importar middleware
import { errorHandler } from './middleware/errorHandler';
import { authMiddleware } from './middleware/auth';
import { uploadMiddleware } from './middleware/upload';

// Importar servicios
import { initializeWasabi } from './services/wasabi';
import { initializeRedis } from './services/redis';
import { initializeEmail } from './services/email';
import { initializeSocketIO } from './services/socket';

// Configuración de variables de entorno
dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Inicializar Prisma
export const prisma = new PrismaClient();

// Configuración de rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutos
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'), // máximo 100 requests por ventana
  message: {
    error: 'Demasiadas solicitudes desde esta IP, por favor inténtalo de nuevo más tarde.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware global
app.use(helmet());
app.use(compression());
app.use(morgan('combined'));
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:3000',
    'http://localhost:3000'
  ],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(limiter);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV
  });
});

// Rutas públicas
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/webhooks', webhookRoutes);

// Rutas protegidas
app.use('/api/events', authMiddleware, eventRoutes);
app.use('/api/media', authMiddleware, mediaRoutes);
app.use('/api/users', authMiddleware, userRoutes);
app.use('/api/upload', authMiddleware, uploadRoutes);
app.use('/api/subscriptions', subscriptionRoutes);

// Middleware de manejo de errores
app.use(errorHandler);

// Ruta 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    path: req.originalUrl
  });
});

// Inicialización de servicios
async function initializeServices() {
  try {
    // Inicializar Wasabi
    await initializeWasabi();
    console.log('✅ Wasabi S3 inicializado correctamente');

    // Inicializar Redis
    await initializeRedis();
    console.log('✅ Redis inicializado correctamente');

    // Inicializar Email
    await initializeEmail();
    console.log('✅ Servicio de email inicializado correctamente');

    // Inicializar Socket.IO
    initializeSocketIO(io);
    console.log('✅ Socket.IO inicializado correctamente');

    // Conectar a la base de datos
    await prisma.$connect();
    console.log('✅ Base de datos conectada correctamente');

  } catch (error) {
    console.error('❌ Error al inicializar servicios:', error);
    process.exit(1);
  }
}

// Manejo de señales de terminación
process.on('SIGTERM', async () => {
  console.log('🔄 Recibida señal SIGTERM, cerrando servidor...');
  await prisma.$disconnect();
  server.close(() => {
    console.log('✅ Servidor cerrado correctamente');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('🔄 Recibida señal SIGINT, cerrando servidor...');
  await prisma.$disconnect();
  server.close(() => {
    console.log('✅ Servidor cerrado correctamente');
    process.exit(0);
  });
});

// Iniciar servidor
const PORT = process.env.PORT || 3001;

async function startServer() {
  await initializeServices();
  
  server.listen(PORT, () => {
    console.log(`🚀 Servidor iniciado en puerto ${PORT}`);
    console.log(`🌍 Ambiente: ${process.env.NODE_ENV || 'development'}`);
    console.log(`📱 Frontend: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
    console.log(`🔗 API: http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('❌ Error al iniciar el servidor:', error);
  process.exit(1);
});

export { app, server, io };
