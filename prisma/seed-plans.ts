import { PrismaClient, BillingInterval } from '@prisma/client';

const prisma = new PrismaClient();

const defaultPlans = [
  {
    name: 'free',
    displayName: 'Gratis',
    description: 'Plan básico para comenzar',
    price: 0,
    currency: 'USD',
    interval: BillingInterval.MONTH,
    intervalCount: 1,
    features: [
      '1 evento activo',
      '1 GB de almacenamiento',
      '100 invitados por evento',
      '7 días de duración del evento',
      'Soporte por email'
    ],
    maxEvents: 1,
    maxStorageGB: 1,
    maxGuestsPerEvent: 100,
    maxEventDuration: 7,
    isActive: true,
    isPopular: false,
    sortOrder: 0
  },
  {
    name: 'starter',
    displayName: 'Starter',
    description: 'Perfecto para eventos pequeños',
    price: 9.99,
    currency: 'USD',
    interval: BillingInterval.MONTH,
    intervalCount: 1,
    features: [
      '5 eventos activos',
      '10 GB de almacenamiento',
      '500 invitados por evento',
      '30 días de duración del evento',
      'Soporte prioritario',
      'Personalización básica',
      'Analytics básicos'
    ],
    maxEvents: 5,
    maxStorageGB: 10,
    maxGuestsPerEvent: 500,
    maxEventDuration: 30,
    isActive: true,
    isPopular: false,
    sortOrder: 1
  },
  {
    name: 'professional',
    displayName: 'Professional',
    description: 'Ideal para organizadores de eventos',
    price: 29.99,
    currency: 'USD',
    interval: BillingInterval.MONTH,
    intervalCount: 1,
    features: [
      '25 eventos activos',
      '100 GB de almacenamiento',
      '2000 invitados por evento',
      '90 días de duración del evento',
      'Soporte prioritario 24/7',
      'Personalización avanzada',
      'Analytics completos',
      'Dominio personalizado',
      'Integración con redes sociales'
    ],
    maxEvents: 25,
    maxStorageGB: 100,
    maxGuestsPerEvent: 2000,
    maxEventDuration: 90,
    isActive: true,
    isPopular: true,
    sortOrder: 2
  },
  {
    name: 'business',
    displayName: 'Business',
    description: 'Para empresas y eventos corporativos',
    price: 79.99,
    currency: 'USD',
    interval: BillingInterval.MONTH,
    intervalCount: 1,
    features: [
      '100 eventos activos',
      '500 GB de almacenamiento',
      '10000 invitados por evento',
      '365 días de duración del evento',
      'Soporte dedicado',
      'Personalización completa',
      'Analytics avanzados',
      'Dominio personalizado',
      'Integración con CRM',
      'API access',
      'White-label disponible'
    ],
    maxEvents: 100,
    maxStorageGB: 500,
    maxGuestsPerEvent: 10000,
    maxEventDuration: 365,
    isActive: true,
    isPopular: false,
    sortOrder: 3
  },
  {
    name: 'enterprise',
    displayName: 'Enterprise',
    description: 'Solución personalizada para grandes organizaciones',
    price: 199.99,
    currency: 'USD',
    interval: BillingInterval.MONTH,
    intervalCount: 1,
    features: [
      'Eventos ilimitados',
      'Almacenamiento ilimitado',
      'Invitados ilimitados',
      'Duración ilimitada del evento',
      'Soporte dedicado 24/7',
      'Personalización completa',
      'Analytics empresariales',
      'Dominios personalizados',
      'Integración completa',
      'API completa',
      'White-label completo',
      'SLA garantizado',
      'Implementación on-premise disponible'
    ],
    maxEvents: null, // ilimitado
    maxStorageGB: null, // ilimitado
    maxGuestsPerEvent: null, // ilimitado
    maxEventDuration: null, // ilimitado
    isActive: true,
    isPopular: false,
    sortOrder: 4
  },
  // Planes anuales con descuento
  {
    name: 'starter-yearly',
    displayName: 'Starter (Anual)',
    description: 'Starter con descuento anual',
    price: 99.99,
    currency: 'USD',
    interval: BillingInterval.YEAR,
    intervalCount: 1,
    features: [
      '5 eventos activos',
      '10 GB de almacenamiento',
      '500 invitados por evento',
      '30 días de duración del evento',
      'Soporte prioritario',
      'Personalización básica',
      'Analytics básicos',
      '2 meses gratis'
    ],
    maxEvents: 5,
    maxStorageGB: 10,
    maxGuestsPerEvent: 500,
    maxEventDuration: 30,
    isActive: true,
    isPopular: false,
    sortOrder: 5
  },
  {
    name: 'professional-yearly',
    displayName: 'Professional (Anual)',
    description: 'Professional con descuento anual',
    price: 299.99,
    currency: 'USD',
    interval: BillingInterval.YEAR,
    intervalCount: 1,
    features: [
      '25 eventos activos',
      '100 GB de almacenamiento',
      '2000 invitados por evento',
      '90 días de duración del evento',
      'Soporte prioritario 24/7',
      'Personalización avanzada',
      'Analytics completos',
      'Dominio personalizado',
      'Integración con redes sociales',
      '2 meses gratis'
    ],
    maxEvents: 25,
    maxStorageGB: 100,
    maxGuestsPerEvent: 2000,
    maxEventDuration: 90,
    isActive: true,
    isPopular: true,
    sortOrder: 6
  },
  {
    name: 'business-yearly',
    displayName: 'Business (Anual)',
    description: 'Business con descuento anual',
    price: 799.99,
    currency: 'USD',
    interval: BillingInterval.YEAR,
    intervalCount: 1,
    features: [
      '100 eventos activos',
      '500 GB de almacenamiento',
      '10000 invitados por evento',
      '365 días de duración del evento',
      'Soporte dedicado',
      'Personalización completa',
      'Analytics avanzados',
      'Dominio personalizado',
      'Integración con CRM',
      'API access',
      'White-label disponible',
      '2 meses gratis'
    ],
    maxEvents: 100,
    maxStorageGB: 500,
    maxGuestsPerEvent: 10000,
    maxEventDuration: 365,
    isActive: true,
    isPopular: false,
    sortOrder: 7
  }
];

async function main() {
  console.log('🌱 Sembrando planes de precios...');

  try {
    // Limpiar planes existentes
    await prisma.pricingPlan.deleteMany();
    console.log('🗑️ Planes existentes eliminados');

    // Crear nuevos planes
    for (const plan of defaultPlans) {
      const createdPlan = await prisma.pricingPlan.create({
        data: plan
      });
      console.log(`✅ Plan creado: ${createdPlan.displayName} - $${createdPlan.price}/${createdPlan.interval.toLowerCase()}`);
    }

    console.log('🎉 Todos los planes han sido sembrados exitosamente!');
    
    // Mostrar resumen
    const totalPlans = await prisma.pricingPlan.count();
    console.log(`📊 Total de planes creados: ${totalPlans}`);
    
    const monthlyPlans = await prisma.pricingPlan.count({
      where: { interval: 'MONTH' }
    });
    console.log(`📅 Planes mensuales: ${monthlyPlans}`);
    
    const yearlyPlans = await prisma.pricingPlan.count({
      where: { interval: 'YEAR' }
    });
    console.log(`📅 Planes anuales: ${yearlyPlans}`);

  } catch (error) {
    console.error('❌ Error al sembrar planes:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Ejecutar si se llama directamente
if (require.main === module) {
  main()
    .then(() => {
      console.log('✅ Script completado exitosamente');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Error en el script:', error);
      process.exit(1);
    });
}

export { main as seedPlans };
