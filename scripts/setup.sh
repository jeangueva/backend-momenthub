#!/bin/bash

# Script de configuración inicial para Vibe Capture Backend
# Este script configura el entorno de desarrollo

set -e

echo "🚀 Configurando Vibe Capture Backend..."

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Función para imprimir mensajes
print_message() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Verificar si Node.js está instalado
check_node() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js no está instalado. Por favor, instala Node.js 18+ primero."
        exit 1
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js 18+ es requerido. Versión actual: $(node -v)"
        exit 1
    fi
    
    print_message "Node.js $(node -v) detectado"
}

# Verificar si npm está instalado
check_npm() {
    if ! command -v npm &> /dev/null; then
        print_error "npm no está instalado. Por favor, instala npm primero."
        exit 1
    fi
    
    print_message "npm $(npm -v) detectado"
}

# Verificar si Docker está instalado
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_warning "Docker no está instalado. Algunas funcionalidades pueden no estar disponibles."
        return 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_warning "Docker Compose no está instalado. Algunas funcionalidades pueden no estar disponibles."
        return 1
    fi
    
    print_message "Docker $(docker --version) detectado"
    print_message "Docker Compose $(docker-compose --version) detectado"
    return 0
}

# Instalar dependencias
install_dependencies() {
    print_info "Instalando dependencias..."
    
    if [ -f "package-lock.json" ]; then
        npm ci
    else
        npm install
    fi
    
    print_message "Dependencias instaladas correctamente"
}

# Configurar variables de entorno
setup_env() {
    print_info "Configurando variables de entorno..."
    
    if [ ! -f ".env" ]; then
        if [ -f "env.example" ]; then
            cp env.example .env
            print_message "Archivo .env creado desde env.example"
            print_warning "Por favor, edita el archivo .env con tus credenciales"
        else
            print_error "Archivo env.example no encontrado"
            exit 1
        fi
    else
        print_message "Archivo .env ya existe"
    fi
}

# Configurar base de datos
setup_database() {
    print_info "Configurando base de datos..."
    
    # Verificar si Docker está disponible
    if check_docker; then
        print_info "Iniciando servicios con Docker Compose..."
        
        # Detener servicios si están corriendo
        docker-compose down 2>/dev/null || true
        
        # Iniciar servicios
        docker-compose up -d postgres redis
        
        # Esperar a que PostgreSQL esté listo
        print_info "Esperando a que PostgreSQL esté listo..."
        sleep 10
        
        # Verificar conexión
        if docker-compose exec -T postgres pg_isready -U postgres; then
            print_message "PostgreSQL está listo"
        else
            print_error "PostgreSQL no está respondiendo"
            exit 1
        fi
        
        # Verificar Redis
        if docker-compose exec -T redis redis-cli ping | grep -q "PONG"; then
            print_message "Redis está listo"
        else
            print_error "Redis no está respondiendo"
            exit 1
        fi
        
    else
        print_warning "Docker no está disponible. Asegúrate de tener PostgreSQL y Redis ejecutándose manualmente."
        print_info "PostgreSQL debe estar en localhost:5432"
        print_info "Redis debe estar en localhost:6379"
    fi
}

# Ejecutar migraciones de base de datos
run_migrations() {
    print_info "Ejecutando migraciones de base de datos..."
    
    # Verificar si Prisma está configurado
    if [ ! -d "prisma" ]; then
        print_error "Directorio prisma no encontrado"
        exit 1
    fi
    
    # Generar cliente de Prisma
    print_info "Generando cliente de Prisma..."
    npx prisma generate
    
    # Ejecutar migraciones
    print_info "Ejecutando migraciones..."
    npx prisma migrate dev --name init
    
    print_message "Migraciones ejecutadas correctamente"
}

# Configurar Git hooks (opcional)
setup_git_hooks() {
    if [ -d ".git" ]; then
        print_info "Configurando Git hooks..."
        
        # Crear directorio de hooks si no existe
        mkdir -p .git/hooks
        
        # Hook de pre-commit para linting
        cat > .git/hooks/pre-commit << 'EOF'
#!/bin/bash
echo "🔍 Ejecutando linting..."
npm run lint
if [ $? -ne 0 ]; then
    echo "❌ Linting falló. Commit abortado."
    exit 1
fi
echo "✅ Linting pasado"
EOF
        
        chmod +x .git/hooks/pre-commit
        print_message "Git hooks configurados"
    fi
}

# Verificar configuración
verify_setup() {
    print_info "Verificando configuración..."
    
    # Verificar archivo .env
    if [ ! -f ".env" ]; then
        print_error "Archivo .env no encontrado"
        exit 1
    fi
    
    # Verificar variables críticas
    source .env
    
    if [ -z "$DATABASE_URL" ]; then
        print_warning "DATABASE_URL no está configurada"
    fi
    
    if [ -z "$JWT_SECRET" ]; then
        print_warning "JWT_SECRET no está configurada"
    fi
    
    if [ -z "$WASABI_ACCESS_KEY_ID" ]; then
        print_warning "WASABI_ACCESS_KEY_ID no está configurada"
    fi
    
    print_message "Configuración verificada"
}

# Mostrar información de acceso
show_access_info() {
    print_info "Información de acceso:"
    
    if check_docker; then
        echo "🌐 Backend API: http://localhost:3001"
        echo "🗄️  PostgreSQL: localhost:5432"
        echo "🔴 Redis: localhost:6379"
        echo "📊 pgAdmin: http://localhost:5050 (admin@vibecapture.com / admin)"
        echo "🔧 Redis Commander: http://localhost:8081"
    else
        echo "🌐 Backend API: http://localhost:3001"
        echo "🗄️  PostgreSQL: localhost:5432"
        echo "🔴 Redis: localhost:6379"
    fi
    
    echo ""
    echo "📝 Comandos útiles:"
    echo "  npm run dev          - Iniciar servidor de desarrollo"
    echo "  npm run build        - Construir para producción"
    echo "  npm run migrate      - Ejecutar migraciones"
    echo "  npm run db:studio    - Abrir Prisma Studio"
    echo "  docker-compose up    - Iniciar todos los servicios"
    echo "  docker-compose down  - Detener todos los servicios"
}

# Función principal
main() {
    echo "🎯 Vibe Capture Backend - Configuración Inicial"
    echo "================================================"
    echo ""
    
    # Verificaciones previas
    check_node
    check_npm
    
    # Configuración
    install_dependencies
    setup_env
    setup_database
    run_migrations
    setup_git_hooks
    verify_setup
    
    echo ""
    echo "🎉 ¡Configuración completada exitosamente!"
    echo ""
    
    show_access_info
    
    echo ""
    print_warning "Recuerda editar el archivo .env con tus credenciales reales"
    print_info "Para iniciar el servidor, ejecuta: npm run dev"
}

# Ejecutar script
main "$@"
