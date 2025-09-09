import { Request, Response } from 'express';
import { prisma } from '../index';
import { stripeService } from '../services/stripe';
import { mercadopagoService } from '../services/mercadopago';
import { 
  CreateSubscriptionRequest, 
  UpdateSubscriptionRequest,
  ApiResponse,
  PaginationInfo,
  SubscriptionStats
} from '../types';
import { asyncErrorHandler } from '../middleware/errorHandler';

class SubscriptionController {
  /**
   * Obtener todos los planes de precios disponibles
   */
  getPricingPlans = asyncErrorHandler(async (req: Request, res: Response) => {
    const { page = 1, limit = 10, active = true } = req.query;
    
    const skip = (Number(page) - 1) * Number(limit);
    const where = active === 'true' ? { isActive: true } : {};

    const [plans, total] = await Promise.all([
      prisma.pricingPlan.findMany({
        where,
        orderBy: { sortOrder: 'asc' },
        skip,
        take: Number(limit)
      }),
      prisma.pricingPlan.count({ where })
    ]);

    const totalPages = Math.ceil(total / Number(limit));
    const paginationInfo: PaginationInfo = {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext: Number(page) < totalPages,
      hasPrev: Number(page) > 1
    };

    const response: ApiResponse = {
      success: true,
      message: 'Planes de precios obtenidos exitosamente',
      data: plans,
      pagination: paginationInfo
    };

    res.json(response);
  });

  /**
   * Obtener plan de precios por ID
   */
  getPricingPlan = asyncErrorHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const plan = await prisma.pricingPlan.findUnique({
      where: { id }
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Plan de precios no encontrado'
      });
    }

    const response: ApiResponse = {
      success: true,
      message: 'Plan de precios obtenido exitosamente',
      data: plan
    };

    res.json(response);
  });

  /**
   * Crear nuevo plan de precios (solo admin)
   */
  createPricingPlan = asyncErrorHandler(async (req: Request, res: Response) => {
    const planData = req.body;

    // Crear plan en la base de datos
    const plan = await prisma.pricingPlan.create({
      data: planData
    });

    // Crear producto y precio en Stripe si está configurado
    if (process.env.STRIPE_SECRET_KEY) {
      try {
        await stripeService.createProductAndPrice(plan);
      } catch (error) {
        console.warn('⚠️ No se pudo crear producto en Stripe:', error);
      }
    }

    // Crear preferencia en MercadoPago si está configurado
    if (process.env.MERCADOPAGO_ACCESS_TOKEN) {
      try {
        await mercadopagoService.createProductAndPrice(plan);
      } catch (error) {
        console.warn('⚠️ No se pudo crear preferencia en MercadoPago:', error);
      }
    }

    const response: ApiResponse = {
      success: true,
      message: 'Plan de precios creado exitosamente',
      data: plan
    };

    res.status(201).json(response);
  });

  /**
   * Actualizar plan de precios (solo admin)
   */
  updatePricingPlan = asyncErrorHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updateData = req.body;

    const plan = await prisma.pricingPlan.update({
      where: { id },
      data: updateData
    });

    // Actualizar producto en Stripe si está configurado
    if (process.env.STRIPE_SECRET_KEY && plan.stripePriceId) {
      try {
        await stripeService.createProductAndPrice(plan);
      } catch (error) {
        console.warn('⚠️ No se pudo actualizar producto en Stripe:', error);
      }
    }

    // Actualizar preferencia en MercadoPago si está configurado
    if (process.env.MERCADOPAGO_ACCESS_TOKEN && plan.mercadopagoPriceId) {
      try {
        await mercadopagoService.createProductAndPrice(plan);
      } catch (error) {
        console.warn('⚠️ No se pudo actualizar preferencia en MercadoPago:', error);
      }
    }

    const response: ApiResponse = {
      success: true,
      message: 'Plan de precios actualizado exitosamente',
      data: plan
    };

    res.json(response);
  });

  /**
   * Eliminar plan de precios (solo admin)
   */
  deletePricingPlan = asyncErrorHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    // Verificar que no haya suscripciones activas con este plan
    const activeSubscriptions = await prisma.subscription.count({
      where: {
        planId: id,
        status: {
          in: ['ACTIVE', 'TRIALING']
        }
      }
    });

    if (activeSubscriptions > 0) {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar un plan con suscripciones activas'
      });
    }

    await prisma.pricingPlan.delete({
      where: { id }
    });

    const response: ApiResponse = {
      success: true,
      message: 'Plan de precios eliminado exitosamente'
    };

    res.json(response);
  });

  /**
   * Obtener suscripción del usuario actual
   */
  getUserSubscription = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const subscription = await prisma.subscription.findUnique({
      where: { userId },
      include: {
        plan: true
      }
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no tiene suscripción activa'
      });
    }

    const response: ApiResponse = {
      success: true,
      message: 'Suscripción obtenida exitosamente',
      data: subscription
    };

    res.json(response);
  });

  /**
   * Crear nueva suscripción
   */
  createSubscription = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { planId, paymentMethod, trialDays = 0 } = req.body as CreateSubscriptionRequest;

    // Verificar que el usuario no tenga una suscripción activa
    const existingSubscription = await prisma.subscription.findUnique({
      where: { userId }
    });

    if (existingSubscription && ['ACTIVE', 'TRIALING'].includes(existingSubscription.status)) {
      return res.status(400).json({
        success: false,
        message: 'Usuario ya tiene una suscripción activa'
      });
    }

    // Obtener plan
    const plan = await prisma.pricingPlan.findUnique({
      where: { id: planId }
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Plan no encontrado'
      });
    }

    // Obtener usuario
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    let checkoutUrl: string;
    let externalId: string;

    if (paymentMethod === 'STRIPE' && process.env.STRIPE_SECRET_KEY) {
      // Crear o obtener cliente en Stripe
      let stripeCustomerId = user.stripeCustomerId;
      if (!stripeCustomerId) {
        stripeCustomerId = await stripeService.createCustomer(user);
        await prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId }
        });
      }

      // Crear producto y precio si no existe
      if (!plan.stripePriceId) {
        await stripeService.createProductAndPrice(plan);
      }

      // Crear sesión de checkout
      const session = await stripeService.createCheckoutSession(
        plan.stripePriceId!,
        stripeCustomerId,
        `${process.env.FRONTEND_URL}/subscription/success?plan=${planId}`,
        `${process.env.FRONTEND_URL}/subscription/cancel?plan=${planId}`,
        {
          userId,
          planId,
          type: 'subscription'
        }
      );

      checkoutUrl = session.url!;
      externalId = session.id;

    } else if (paymentMethod === 'MERCADOPAGO' && process.env.MERCADOPAGO_ACCESS_TOKEN) {
      // Crear o obtener cliente en MercadoPago
      let mercadopagoCustomerId = user.mercadopagoCustomerId;
      if (!mercadopagoCustomerId) {
        mercadopagoCustomerId = await mercadopagoService.createCustomer(user);
        await prisma.user.update({
          where: { id: userId },
          data: { mercadopagoCustomerId }
        });
      }

      // Crear preferencia de suscripción
      const preference = await mercadopagoService.createSubscriptionPreference(
        plan,
        userId,
        mercadopagoCustomerId
      );

      checkoutUrl = preference.init_point || preference.sandbox_init_point;
      externalId = preference.id;

    } else {
      return res.status(400).json({
        success: false,
        message: 'Método de pago no soportado o no configurado'
      });
    }

    // Crear suscripción en estado pendiente
    const subscription = await prisma.subscription.create({
      data: {
        userId,
        planId,
        status: 'INCOMPLETE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 días por defecto
        metadata: {
          paymentMethod,
          externalId,
          trialDays
        }
      },
      include: {
        plan: true
      }
    });

    const response: ApiResponse = {
      success: true,
      message: 'Suscripción creada exitosamente',
      data: {
        subscription,
        checkoutUrl,
        externalId
      }
    };

    res.status(201).json(response);
  });

  /**
   * Cancelar suscripción
   */
  cancelSubscription = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { cancelAtPeriodEnd = true } = req.body;

    const subscription = await prisma.subscription.findUnique({
      where: { userId }
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no tiene suscripción activa'
      });
    }

    if (subscription.status === 'CANCELED') {
      return res.status(400).json({
        success: false,
        message: 'La suscripción ya está cancelada'
      });
    }

    // Cancelar en Stripe si existe
    if (subscription.stripeSubscriptionId && process.env.STRIPE_SECRET_KEY) {
      try {
        await stripeService.cancelSubscription(subscription.stripeSubscriptionId, cancelAtPeriodEnd);
      } catch (error) {
        console.warn('⚠️ No se pudo cancelar suscripción en Stripe:', error);
      }
    }

    // Cancelar en MercadoPago si existe
    if (subscription.mercadopagoSubscriptionId && process.env.MERCADOPAGO_ACCESS_TOKEN) {
      // MercadoPago no tiene cancelación nativa, se marca como cancelada localmente
    }

    // Actualizar estado local
    const updatedSubscription = await prisma.subscription.update({
      where: { userId },
      data: {
        status: cancelAtPeriodEnd ? 'ACTIVE' : 'CANCELED',
        cancelAtPeriodEnd,
        canceledAt: cancelAtPeriodEnd ? undefined : new Date()
      },
      include: {
        plan: true
      }
    });

    const response: ApiResponse = {
      success: true,
      message: cancelAtPeriodEnd 
        ? 'Suscripción se cancelará al final del período actual'
        : 'Suscripción cancelada inmediatamente',
      data: updatedSubscription
    };

    res.json(response);
  });

  /**
   * Reactivar suscripción cancelada
   */
  reactivateSubscription = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const subscription = await prisma.subscription.findUnique({
      where: { userId }
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no tiene suscripción'
      });
    }

    if (subscription.status !== 'CANCELED' && !subscription.cancelAtPeriodEnd) {
      return res.status(400).json({
        success: false,
        message: 'La suscripción no está cancelada'
      });
    }

    // Reactivar en Stripe si existe
    if (subscription.stripeSubscriptionId && process.env.STRIPE_SECRET_KEY) {
      try {
        await stripeService.reactivateSubscription(subscription.stripeSubscriptionId);
      } catch (error) {
        console.warn('⚠️ No se pudo reactivar suscripción en Stripe:', error);
      }
    }

    // Actualizar estado local
    const updatedSubscription = await prisma.subscription.update({
      where: { userId },
      data: {
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        canceledAt: null
      },
      include: {
        plan: true
      }
    });

    const response: ApiResponse = {
      success: true,
      message: 'Suscripción reactivada exitosamente',
      data: updatedSubscription
    };

    res.json(response);
  });

  /**
   * Obtener historial de pagos del usuario
   */
  getUserPaymentHistory = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { page = 1, limit = 10 } = req.query;
    
    const skip = (Number(page) - 1) * Number(limit);

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: Number(limit),
        include: {
          subscription: {
            include: {
              plan: true
            }
          }
        }
      }),
      prisma.payment.count({ where: { userId } })
    ]);

    const totalPages = Math.ceil(total / Number(limit));
    const paginationInfo: PaginationInfo = {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext: Number(page) < totalPages,
      hasPrev: Number(page) > 1
    };

    const response: ApiResponse = {
      success: true,
      message: 'Historial de pagos obtenido exitosamente',
      data: payments,
      pagination: paginationInfo
    };

    res.json(response);
  });

  /**
   * Obtener estadísticas de suscripciones (solo admin)
   */
  getSubscriptionStats = asyncErrorHandler(async (req: Request, res: Response) => {
    const [
      totalSubscriptions,
      activeSubscriptions,
      trialSubscriptions,
      canceledSubscriptions,
      totalRevenue,
      monthlyRevenue
    ] = await Promise.all([
      prisma.subscription.count(),
      prisma.subscription.count({
        where: { status: 'ACTIVE' }
      }),
      prisma.subscription.count({
        where: { status: 'TRIALING' }
      }),
      prisma.subscription.count({
        where: { status: 'CANCELED' }
      }),
      prisma.payment.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: { amount: true }
      }),
      prisma.payment.aggregate({
        where: {
          status: 'SUCCEEDED',
          createdAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
          }
        },
        _sum: { amount: true }
      })
    ]);

    const stats: SubscriptionStats = {
      totalSubscriptions,
      activeSubscriptions,
      trialSubscriptions,
      canceledSubscriptions,
      totalRevenue: totalRevenue._sum.amount || 0,
      monthlyRevenue: monthlyRevenue._sum.amount || 0,
      conversionRate: totalSubscriptions > 0 ? (activeSubscriptions / totalSubscriptions) * 100 : 0
    };

    const response: ApiResponse = {
      success: true,
      message: 'Estadísticas de suscripciones obtenidas exitosamente',
      data: stats
    };

    res.json(response);
  });

  /**
   * Cambiar plan de suscripción
   */
  changeSubscriptionPlan = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { newPlanId } = req.body;

    const subscription = await prisma.subscription.findUnique({
      where: { userId },
      include: {
        plan: true
      }
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no tiene suscripción activa'
      });
    }

    if (subscription.status !== 'ACTIVE' && subscription.status !== 'TRIALING') {
      return res.status(400).json({
        success: false,
        message: 'Solo se puede cambiar el plan de suscripciones activas'
      });
    }

    const newPlan = await prisma.pricingPlan.findUnique({
      where: { id: newPlanId }
    });

    if (!newPlan) {
      return res.status(404).json({
        success: false,
        message: 'Nuevo plan no encontrado'
      });
    }

    // Si es el mismo plan, no hacer nada
    if (subscription.planId === newPlanId) {
      return res.status(400).json({
        success: false,
        message: 'El usuario ya tiene este plan'
      });
    }

    // Crear nueva suscripción con el nuevo plan
    const newSubscription = await prisma.subscription.create({
      data: {
        userId,
        planId: newPlanId,
        status: 'ACTIVE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        stripeCustomerId: subscription.stripeCustomerId,
        mercadopagoCustomerId: subscription.mercadopagoCustomerId,
        metadata: {
          previousPlanId: subscription.planId,
          changeReason: 'plan_change'
        }
      },
      include: {
        plan: true
      }
    });

    // Marcar suscripción anterior como cancelada
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'CANCELED',
        endedAt: new Date()
      }
    });

    const response: ApiResponse = {
      success: true,
      message: 'Plan de suscripción cambiado exitosamente',
      data: newSubscription
    };

    res.json(response);
  });

  /**
   * Obtener métodos de pago del usuario
   */
  getUserPaymentMethods = asyncErrorHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    let stripeMethods: any[] = [];
    let mercadopagoMethods: any[] = [];

    // Obtener métodos de Stripe
    if (user.stripeCustomerId && process.env.STRIPE_SECRET_KEY) {
      try {
        stripeMethods = await stripeService.getCustomerPaymentMethods(user.stripeCustomerId);
      } catch (error) {
        console.warn('⚠️ No se pudieron obtener métodos de pago de Stripe:', error);
      }
    }

    // Obtener métodos de MercadoPago
    if (user.mercadopagoCustomerId && process.env.MERCADOPAGO_ACCESS_TOKEN) {
      try {
        mercadopagoMethods = await mercadopagoService.getCustomerCards(user.mercadopagoCustomerId);
      } catch (error) {
        console.warn('⚠️ No se pudieron obtener métodos de pago de MercadoPago:', error);
      }
    }

    const response: ApiResponse = {
      success: true,
      message: 'Métodos de pago obtenidos exitosamente',
      data: {
        stripe: stripeMethods,
        mercadopago: mercadopagoMethods
      }
    };

    res.json(response);
  });
}

// Instancia singleton
export const subscriptionController = new SubscriptionController();
