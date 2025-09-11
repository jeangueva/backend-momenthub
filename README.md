# Vibe Capture Backend

Backend completo para la plataforma Vibe Capture, una solución de captura de momentos de eventos con intercambio de archivos basado en QR.

## 🚀 Características

- **API REST completa** con Express.js y TypeScript
- **Autenticación JWT** con refresh tokens
- **Base de datos PostgreSQL** con Prisma ORM
- **Subida de archivos** a Wasabi S3
- **Procesamiento de medios** con Sharp y FFmpeg
- **Códigos QR** para eventos
- **Sistema de suscripciones** con Stripe y MercadoPago
- **Cache Redis** para optimización
- **WebSockets** para actualizaciones en tiempo real
- **Rate limiting** y seguridad
- **Documentación API** completa

## 🛠️ Tecnologías

- **Node.js** con TypeScript
- **Express.js** como framework web
- **PostgreSQL** como base de datos
- **Prisma** como ORM
- **Redis** para cache y colas
- **JWT** para autenticación
- **Wasabi S3** para almacenamiento
- **Sharp** para procesamiento de imágenes
- **FFmpeg** para procesamiento de videos
- **Socket.IO** para WebSockets
- **Stripe** y **MercadoPago** para pagos

## 📦 Instalación

1. **Clonar el repositorio**
   ```bash
   git clone <repository-url>
   cd backend-vibe-capture
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Configurar variables de entorno**
   ```bash
   cp env.example .env
   ```
   
   Editar `.env` con tus configuraciones:
   ```env
   # Base de datos
   DATABASE_URL="postgresql://username:password@localhost:5432/vibe_capture_db"
   
   # JWT
   JWT_SECRET=your-super-secret-jwt-key-here
   JWT_REFRESH_SECRET=your-super-secret-refresh-key-here
   
   # Wasabi S3
   WASABI_ACCESS_KEY_ID=your_wasabi_access_key
   WASABI_SECRET_ACCESS_KEY=your_wasabi_secret_key
   WASABI_REGION=us-east-1
   WASABI_BUCKET_NAME=your-bucket-name
   
   # Redis
   REDIS_URL=redis://localhost:6379
   ```

4. **Configurar base de datos**
   ```bash
   # Ejecutar migraciones
   npm run migrate
   
   # Poblar datos iniciales
   npm run db:seed
   ```

5. **Iniciar el servidor**
   ```bash
   # Desarrollo
   npm run dev
   
   # Producción
   npm run build
   npm start
   ```

## 🐳 Docker

### Desarrollo con Docker Compose

```bash
# Iniciar todos los servicios
docker-compose up -d

# Ver logs
docker-compose logs -f

# Detener servicios
docker-compose down
```

### Servicios incluidos

- **PostgreSQL** (puerto 5432)
- **Redis** (puerto 6379)
- **Backend** (puerto 3001)
- **pgAdmin** (puerto 5050)
- **Redis Commander** (puerto 8081)

## 🔧 Configuración

### Variables de Entorno

| Variable | Descripción | Requerido |
|----------|-------------|-----------|
| `DATABASE_URL` | URL de conexión a PostgreSQL | ✅ |
| `JWT_SECRET` | Clave secreta para JWT | ✅ |
| `JWT_REFRESH_SECRET` | Clave secreta para refresh tokens | ✅ |
| `WASABI_ACCESS_KEY_ID` | Clave de acceso de Wasabi | ✅ |
| `WASABI_SECRET_ACCESS_KEY` | Clave secreta de Wasabi | ✅ |
| `WASABI_BUCKET_NAME` | Nombre del bucket de Wasabi | ✅ |
| `REDIS_URL` | URL de conexión a Redis | ✅ |
| `FRONTEND_URL` | URL del frontend | ✅ |

### Base de Datos

El esquema de la base de datos está definido en `prisma/schema.prisma`. Incluye:

- **Users**: Usuarios de la plataforma
- **Events**: Eventos creados por usuarios
- **Media**: Archivos subidos por invitados
- **Comments**: Comentarios en medios
- **Guests**: Invitados de eventos
- **Subscriptions**: Suscripciones de usuarios
- **Payments**: Pagos realizados
- **PricingPlans**: Planes de precios

## 🏗️ Estructura del Proyecto

```
src/
├── controllers/        # Controladores de la API
│   ├── authController.ts
│   ├── eventController.ts
│   ├── mediaController.ts
│   └── ...
├── middleware/         # Middleware personalizado
│   ├── auth.ts
│   ├── errorHandler.ts
│   └── validation.ts
├── routes/            # Rutas de la API
│   ├── auth.ts
│   ├── events.ts
│   ├── media.ts
│   └── ...
├── services/          # Servicios externos
│   ├── wasabi.ts
│   ├── redis.ts
│   ├── stripe.ts
│   └── ...
├── types/             # Tipos TypeScript
│   └── index.ts
└── index.ts           # Punto de entrada
```

## 🔌 API Endpoints

### Autenticación
- `POST /api/auth/register` - Registrar usuario
- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/logout` - Cerrar sesión
- `GET /api/auth/me` - Obtener usuario actual

### Eventos
- `GET /api/events` - Obtener eventos del usuario
- `POST /api/events` - Crear evento
- `GET /api/events/:id` - Obtener evento específico
- `PUT /api/events/:id` - Actualizar evento
- `DELETE /api/events/:id` - Eliminar evento

### Medios
- `GET /api/media/event/:eventId` - Obtener medios de un evento
- `POST /api/upload/event/:eventId` - Subir archivos
- `DELETE /api/media/:id` - Eliminar medio

### Público
- `GET /api/public/event/:eventId` - Información pública del evento
- `GET /api/public/gallery/:eventId` - Galería pública
- `POST /api/public/upload/:eventId` - Subir archivos públicos

## 🔒 Seguridad

- **JWT Authentication** con refresh tokens
- **Rate limiting** para prevenir abuso
- **CORS** configurado para el frontend
- **Helmet** para headers de seguridad
- **Validación** de datos con Zod
- **Sanitización** de inputs
- **Encriptación** de contraseñas con bcrypt

## 📊 Monitoreo

- **Health check** en `/health`
- **Logs estructurados** con Morgan
- **Métricas** de rendimiento
- **Error tracking** centralizado

## 🧪 Testing

```bash
# Ejecutar tests
npm run test

# Tests en modo watch
npm run test:watch

# Coverage
npm run test:coverage
```

## 📦 Scripts Disponibles

```bash
# Desarrollo
npm run dev          # Iniciar servidor de desarrollo
npm run build        # Construir para producción
npm start            # Iniciar servidor de producción

# Base de datos
npm run migrate      # Ejecutar migraciones
npm run migrate:deploy # Desplegar migraciones
npm run db:seed      # Poblar datos iniciales
npm run db:studio    # Abrir Prisma Studio

# Linting
npm run lint         # Ejecutar linter
npm run lint:fix     # Corregir errores de linting
```

## 🚀 Despliegue

### Heroku

1. Crear aplicación en Heroku
2. Configurar variables de entorno
3. Conectar repositorio
4. Desplegar automáticamente

### Docker

```bash
# Construir imagen
docker build -t vibe-capture-backend .

# Ejecutar contenedor
docker run -p 3001:3001 vibe-capture-backend
```

### AWS/GCP/Azure

1. Configurar base de datos PostgreSQL
2. Configurar Redis
3. Configurar Wasabi S3
4. Desplegar aplicación
5. Configurar variables de entorno

## 🔧 Desarrollo

### Estructura de Commits

```
feat: nueva funcionalidad
fix: corrección de bug
docs: documentación
style: formato de código
refactor: refactorización
test: tests
chore: tareas de mantenimiento
```

### Pull Requests

1. Crear rama desde `main`
2. Implementar cambios
3. Ejecutar tests
4. Crear pull request
5. Revisar y mergear

## 📈 Performance

- **Compresión** con gzip
- **Cache** con Redis
- **Optimización** de consultas
- **Lazy loading** de datos
- **Rate limiting** inteligente

## 🔍 Debugging

```bash
# Logs detallados
DEBUG=* npm run dev

# Logs específicos
DEBUG=app:*,prisma:* npm run dev
```

## 🤝 Contribución

1. Fork el proyecto
2. Crear una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abrir un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver `LICENSE` para más detalles.

## 🆘 Soporte

Si tienes problemas o preguntas:

1. Revisar la documentación
2. Buscar en issues existentes
3. Crear un nuevo issue con detalles del problema

## 🔗 Enlaces Útiles

- [Documentación de Express](https://expressjs.com/)
- [Documentación de Prisma](https://www.prisma.io/docs)
- [Documentación de PostgreSQL](https://www.postgresql.org/docs/)
- [Documentación de Redis](https://redis.io/documentation)

## 🚀 Características

### Core Features
- **Gestión de Eventos**: Crear, editar y gestionar eventos personalizables
- **Sistema de Archivos**: Subida y descarga de fotos/videos con Wasabi S3
- **Códigos QR**: Generación automática de códigos QR para eventos y archivos
- **API Pública**: Endpoints para invitados sin autenticación
- **Autenticación JWT**: Sistema seguro de autenticación y autorización

### Sistema de Pagos y Suscripciones
- **Stripe Integration**: Pagos con tarjetas de crédito/débito
- **MercadoPago Integration**: Pagos para mercado latinoamericano
- **Planes de Suscripción**: Mensuales y anuales con descuentos
- **Gestión de Pagos**: Historial, reembolsos y facturación
- **Webhooks**: Procesamiento automático de notificaciones de pago
- **Portal de Facturación**: Gestión de suscripciones para usuarios

### Planes Disponibles
- **Gratis**: 1 evento, 1GB, 100 invitados
- **Starter**: $9.99/mes - 5 eventos, 10GB, 500 invitados
- **Professional**: $29.99/mes - 25 eventos, 100GB, 2000 invitados
- **Business**: $79.99/mes - 100 eventos, 500GB, 10000 invitados
- **Enterprise**: $199.99/mes - Ilimitado
- **Planes Anuales**: Con descuento de 2 meses gratis

## 🏗️ Arquitectura

```
src/
├── controllers/          # Lógica de negocio
│   ├── eventController.ts    # Gestión de eventos
│   ├── mediaController.ts    # Gestión de medios
│   ├── subscriptionController.ts # Gestión de suscripciones
│   └── webhookController.ts  # Procesamiento de webhooks
├── middleware/           # Middleware personalizado
│   ├── auth.ts              # Autenticación JWT
│   ├── upload.ts            # Subida de archivos
│   ├── validation.ts        # Validación de datos
│   └── errorHandler.ts      # Manejo de errores
├── routes/               # Definición de rutas
│   ├── events.ts             # Rutas de eventos
│   ├── media.ts              # Rutas de medios
│   ├── subscriptions.ts      # Rutas de suscripciones
│   ├── webhooks.ts           # Rutas de webhooks
│   └── public.ts             # Rutas públicas
├── services/             # Servicios externos
│   ├── wasabi.ts             # Almacenamiento S3
│   ├── stripe.ts             # Integración Stripe
│   ├── mercadopago.ts        # Integración MercadoPago
│   ├── qrCode.ts             # Generación QR
│   └── redis.ts              # Cache y colas
└── types/                # Tipos TypeScript
```

## 🛠️ Tecnologías

- **Backend**: Node.js + Express.js + TypeScript
- **Base de Datos**: PostgreSQL + Prisma ORM
- **Almacenamiento**: Wasabi S3 (compatible AWS S3)
- **Pagos**: Stripe + MercadoPago
- **Cache**: Redis para sesiones y colas
- **Autenticación**: JWT con refresh tokens
- **Archivos**: Multer + Sharp + FFmpeg
- **Códigos QR**: Biblioteca QRCode
- **Contenedores**: Docker + Docker Compose

## 📋 Prerrequisitos

- Node.js 18+ y npm 8+
- PostgreSQL 13+
- Redis 6+
- Docker y Docker Compose (opcional)
- Cuentas en Wasabi, Stripe y/o MercadoPago

## 🚀 Instalación

### 1. Clonar y configurar
```bash
cd backend
npm install
cp env.example .env
# Editar .env con tus credenciales
```

### 2. Configurar base de datos
```bash
# Con Docker (recomendado)
docker-compose up -d postgres redis

# Sin Docker
# Instalar PostgreSQL y Redis localmente
```

### 3. Ejecutar migraciones
```bash
npm run migrate
npm run seed:plans  # Sembrar planes de precios
```

### 4. Iniciar servicios
```bash
# Desarrollo
npm run dev

# Producción
npm run build
npm start
```

## 🔧 Configuración

### Variables de Entorno Principales

```bash
# Base de datos
DATABASE_URL="postgresql://user:pass@localhost:5432/vibe_capture_db"

# Wasabi S3
WASABI_ACCESS_KEY_ID=your_key
WASABI_SECRET_ACCESS_KEY=your_secret
WASABI_BUCKET_NAME=your_bucket

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# MercadoPago
MERCADOPAGO_ACCESS_TOKEN=TEST_...
MERCADOPAGO_WEBHOOK_SECRET=your_secret
```

### Configuración de Wasabi

1. Crear cuenta en [Wasabi.com](https://wasabi.com)
2. Crear bucket S3
3. Generar claves de acceso
4. Configurar CORS para el bucket

### Configuración de Stripe

1. Crear cuenta en [Stripe.com](https://stripe.com)
2. Obtener claves de API (test y live)
3. Configurar webhook endpoint: `/api/webhooks/stripe`
4. Configurar eventos: `checkout.session.completed`, `invoice.payment_succeeded`, etc.

### Configuración de MercadoPago

1. Crear cuenta en [MercadoPago.com](https://mercadopago.com)
2. Obtener Access Token
3. Configurar webhook endpoint: `/api/webhooks/mercadopago`

## 📚 API Endpoints

### Autenticación
- `POST /api/auth/register` - Registro de usuario
- `POST /api/auth/login` - Inicio de sesión
- `POST /api/auth/refresh` - Renovar token
- `POST /api/auth/logout` - Cerrar sesión

### Eventos
- `GET /api/events` - Listar eventos del usuario
- `POST /api/events` - Crear nuevo evento
- `GET /api/events/:id` - Obtener evento específico
- `PUT /api/events/:id` - Actualizar evento
- `DELETE /api/events/:id` - Eliminar evento

### Medios
- `GET /api/media/event/:eventId` - Medios de un evento
- `POST /api/media/upload` - Subir archivos
- `GET /api/media/:id` - Obtener medio específico
- `DELETE /api/media/:id` - Eliminar medio

### Suscripciones
- `GET /api/subscriptions/plans` - Listar planes disponibles
- `GET /api/subscriptions/my-subscription` - Suscripción del usuario
- `POST /api/subscriptions/create` - Crear suscripción
- `PATCH /api/subscriptions/cancel` - Cancelar suscripción
- `PATCH /api/subscriptions/reactivate` - Reactivar suscripción
- `GET /api/subscriptions/payment-history` - Historial de pagos

### Webhooks
- `POST /api/webhooks/stripe` - Webhook de Stripe
- `POST /api/webhooks/mercadopago` - Webhook de MercadoPago

### Público (sin autenticación)
- `GET /api/public/event/:eventId` - Información del evento
- `GET /api/public/gallery/:eventId` - Galería pública
- `POST /api/public/upload/:eventId` - Subida de invitados
- `GET /api/public/qr/:eventId` - Código QR del evento

## 💳 Sistema de Pagos

### Flujo de Suscripción

1. **Selección de Plan**: Usuario elige plan y método de pago
2. **Creación de Cliente**: Se crea cliente en Stripe/MercadoPago
3. **Checkout**: Redirección a página de pago
4. **Confirmación**: Webhook procesa confirmación
5. **Activación**: Suscripción se activa automáticamente

### Métodos de Pago Soportados

- **Stripe**: Tarjetas de crédito/débito, Apple Pay, Google Pay
- **MercadoPago**: Tarjetas, transferencias, efectivo, billeteras digitales

### Gestión de Suscripciones

- Cambio de plan
- Cancelación (inmediata o al final del período)
- Reactivación
- Períodos de gracia
- Reintentos automáticos de pago

## 🗄️ Base de Datos

### Modelos Principales

- **User**: Usuarios de la plataforma
- **Event**: Eventos creados por usuarios
- **Media**: Archivos subidos por invitados
- **PricingPlan**: Planes de suscripción disponibles
- **Subscription**: Suscripciones activas de usuarios
- **Payment**: Historial de pagos realizados

### Relaciones

```
User (1) ←→ (1) Subscription
User (1) ←→ (N) Event
User (1) ←→ (N) Payment
Event (1) ←→ (N) Media
Event (1) ←→ (N) Guest
Subscription (1) ←→ (1) PricingPlan
```

## 🔒 Seguridad

- **JWT**: Tokens seguros con refresh automático
- **Rate Limiting**: Protección contra spam y ataques
- **CORS**: Configuración segura de origen cruzado
- **Helmet**: Headers de seguridad HTTP
- **Validación**: Validación de entrada con express-validator
- **Sanitización**: Limpieza de datos de entrada

## 🧪 Testing

```bash
# Ejecutar tests
npm test

# Tests en modo watch
npm run test:watch

# Cobertura de código
npm run test:coverage
```

## 🚀 Deployment

### Docker
```bash
# Construir imagen
docker build -t vibe-capture-backend .

# Ejecutar contenedor
docker run -p 3001:3001 --env-file .env vibe-capture-backend
```

### Docker Compose
```bash
# Iniciar todos los servicios
docker-compose up -d

# Ver logs
docker-compose logs -f backend
```

### Variables de Producción
- `NODE_ENV=production`
- `DATABASE_URL` (PostgreSQL en producción)
- `REDIS_URL` (Redis en producción)
- Claves de producción de Stripe/MercadoPago

## 📊 Monitoreo

- **Logs**: Morgan para logging HTTP
- **Errores**: Manejo centralizado con stack traces
- **Métricas**: Endpoints de health check
- **Performance**: Compresión y cache headers

## 🔧 Mantenimiento

### Tareas Programadas
- Limpieza de archivos expirados
- Verificación de suscripciones vencidas
- Backup de base de datos
- Limpieza de logs antiguos

### Comandos Útiles
```bash
# Migraciones de base de datos
npm run migrate

# Sembrar datos de prueba
npm run seed:plans

# Abrir Prisma Studio
npm run db:studio

# Verificar estado de servicios
curl http://localhost:3001/health
```

## 🤝 Contribución

1. Fork del repositorio
2. Crear rama feature (`git checkout -b feature/AmazingFeature`)
3. Commit cambios (`git commit -m 'Add AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abrir Pull Request

## 📝 Licencia

Este proyecto está bajo la Licencia MIT. Ver `LICENSE` para más detalles.

## 🆘 Soporte

- **Documentación**: [docs.vibecapture.com](https://docs.vibecapture.com)
- **Issues**: [GitHub Issues](https://github.com/vibecapture/backend/issues)
- **Email**: support@vibecapture.com
- **Discord**: [Comunidad Vibe Capture](https://discord.gg/vibecapture)

## 🗺️ Roadmap

### Próximas Funcionalidades
- [ ] Sistema de cupones y descuentos
- [ ] Facturación automática
- [ ] Integración con más pasarelas de pago
- [ ] Analytics avanzados de eventos
- [ ] API GraphQL
- [ ] Webhooks personalizados
- [ ] Sistema de notificaciones push
- [ ] Integración con calendarios

### Mejoras Técnicas
- [ ] Cache distribuido con Redis Cluster
- [ ] Microservicios con gRPC
- [ ] Event sourcing para auditoría
- [ ] CI/CD con GitHub Actions
- [ ] Monitoreo con Prometheus + Grafana
- [ ] Logs centralizados con ELK Stack

---

**Desarrollado con ❤️ por el equipo de Vibe Capture**
