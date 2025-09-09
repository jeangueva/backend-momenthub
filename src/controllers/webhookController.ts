import { Request, Response } from 'express';
import { prisma } from '../index';
import { stripeService } from '../services/stripe';
import { mercadopagoService } from '../services/mercadopago';
import { PaymentStatus, SubscriptionStatus } from '../types';
import { asyncErrorHandler } from '../middleware/errorHandler';

class WebhookController {
  /**
   * Procesar webhook de Stripe
   */
  processStripeWebhook = asyncErrorHandler(async (req: Request, res: Response) => {
    const signature = req.headers['stripe-signature'] as string;
    
    if (!signature) {
      return res.status(400).json({
        success: false,
        message: 'Firma de Stripe no proporcionada'
      });
    }

    try {
      const event = await stripeService.processWebhook(req.body, signature);
      
      // Procesar diferentes tipos de eventos
      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleStripeCheckoutCompleted(event.data.object);
          break;
          
        case 'invoice.payment_succeeded':
          await this.handleStripeInvoicePaymentSucceeded(event.data.object);
          break;
          
        case 'invoice.payment_failed':
          await this.handleStripeInvoicePaymentFailed(event.data.object);
          break;
          
        case 'customer.subscription.created':
          await this.handleStripeSubscriptionCreated(event.data.object);
          break;
          
        case 'customer.subscription.updated':
          await this.handleStripeSubscriptionUpdated(event.data.object);
          break;
          
        case 'customer.subscription.deleted':
          await this.handleStripeSubscriptionDeleted(event.data.object);
          break;
          
        case 'payment_intent.succeeded':
          await this.handleStripePaymentIntentSucceeded(event.data.object);
          break;
          
        case 'payment_intent.payment_failed':
          await this.handleStripePaymentIntentFailed(event.data.object);
          break;
          
        default:
          console.log(`⚠️ Evento de Stripe no manejado: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error) {
      console.error('❌ Error al procesar webhook de Stripe:', error);
      res.status(400).json({
        success: false,
        message: 'Error al procesar webhook'
      });
    }
  });

  /**
   * Procesar webhook de MercadoPago
   */
  processMercadoPagoWebhook = asyncErrorHandler(async (req: Request, res: Response) => {
    try {
      const payload = await mercadopagoService.processWebhook(req.body);
      
      // MercadoPago envía diferentes tipos de notificaciones
      if (payload.type === 'payment') {
        await this.handleMercadoPagoPayment(payload.data);
      } else if (payload.type === 'subscription') {
        await this.handleMercadoPagoSubscription(payload.data);
      }

      res.json({ received: true });
    } catch (error) {
      console.error('❌ Error al procesar webhook de MercadoPago:', error);
      res.status(400).json({
        success: false,
        message: 'Error al procesar webhook'
      });
    }
  });

  /**
   * Manejar checkout completado de Stripe
   */
  private async handleStripeCheckoutCompleted(session: any) {
    try {
      const { userId, planId, type } = session.metadata;
      
      if (type === 'subscription') {
        // Actualizar suscripción
        await prisma.subscription.updateMany({
          where: {
            userId,
            planId,
            status: 'INCOMPLETE'
          },
          data: {
            status: 'ACTIVE',
            stripeSubscriptionId: session.subscription,
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          }
        });

        // Crear registro de pago
        await prisma.payment.create({
          data: {
            userId,
            amount: session.amount_total / 100, // Stripe usa centavos
            currency: session.currency.toUpperCase(),
            status: PaymentStatus.SUCCEEDED,
            paymentMethod: 'STRIPE',
            stripePaymentIntentId: session.payment_intent,
            description: `Suscripción ${planId}`,
            metadata: {
              sessionId: session.id,
              planId
            }
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar checkout completado de Stripe:', error);
    }
  }

  /**
   * Manejar pago de factura exitoso de Stripe
   */
  private async handleStripeInvoicePaymentSucceeded(invoice: any) {
    try {
      const subscriptionId = invoice.subscription;
      
      if (subscriptionId) {
        // Actualizar suscripción
        await prisma.subscription.updateMany({
          where: { stripeSubscriptionId: subscriptionId },
          data: {
            status: 'ACTIVE',
            currentPeriodStart: new Date(invoice.period_start * 1000),
            currentPeriodEnd: new Date(invoice.period_end * 1000)
          }
        });

        // Crear registro de pago
        const subscription = await prisma.subscription.findFirst({
          where: { stripeSubscriptionId: subscriptionId }
        });

        if (subscription) {
          await prisma.payment.create({
            data: {
              userId: subscription.userId,
              subscriptionId: subscription.id,
              amount: invoice.amount_paid / 100,
              currency: invoice.currency.toUpperCase(),
              status: PaymentStatus.SUCCEEDED,
              paymentMethod: 'STRIPE',
              stripePaymentIntentId: invoice.payment_intent,
              description: `Renovación de suscripción`,
              metadata: {
                invoiceId: invoice.id,
                subscriptionId
              }
            }
          });
        }
      }
    } catch (error) {
      console.error('❌ Error al manejar pago de factura exitoso de Stripe:', error);
    }
  }

  /**
   * Manejar pago de factura fallido de Stripe
   */
  private async handleStripeInvoicePaymentFailed(invoice: any) {
    try {
      const subscriptionId = invoice.subscription;
      
      if (subscriptionId) {
        // Actualizar estado de suscripción
        await prisma.subscription.updateMany({
          where: { stripeSubscriptionId: subscriptionId },
          data: {
            status: 'PAST_DUE'
          }
        });

        // Crear registro de pago fallido
        const subscription = await prisma.subscription.findFirst({
          where: { stripeSubscriptionId: subscriptionId }
        });

        if (subscription) {
          await prisma.payment.create({
            data: {
              userId: subscription.userId,
              subscriptionId: subscription.id,
              amount: invoice.amount_due / 100,
              currency: invoice.currency.toUpperCase(),
              status: PaymentStatus.FAILED,
              paymentMethod: 'STRIPE',
              description: `Pago fallido de suscripción`,
              failureReason: invoice.last_payment_error?.message || 'Pago fallido',
              metadata: {
                invoiceId: invoice.id,
                subscriptionId
              }
            }
          });
        }
      }
    } catch (error) {
      console.error('❌ Error al manejar pago de factura fallido de Stripe:', error);
    }
  }

  /**
   * Manejar suscripción creada en Stripe
   */
  private async handleStripeSubscriptionCreated(subscription: any) {
    try {
      const { userId } = subscription.metadata;
      
      if (userId) {
        // Actualizar suscripción local
        await prisma.subscription.updateMany({
          where: {
            userId,
            status: 'INCOMPLETE'
          },
          data: {
            stripeSubscriptionId: subscription.id,
            status: subscription.status === 'active' ? 'ACTIVE' : 'INCOMPLETE',
            currentPeriodStart: new Date(subscription.current_period_start * 1000),
            currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            trialStart: subscription.trial_start ? new Date(subscription.trial_start * 1000) : null,
            trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar suscripción creada en Stripe:', error);
    }
  }

  /**
   * Manejar suscripción actualizada en Stripe
   */
  private async handleStripeSubscriptionUpdated(subscription: any) {
    try {
      const { userId } = subscription.metadata;
      
      if (userId) {
        // Actualizar suscripción local
        await prisma.subscription.updateMany({
          where: { userId },
          data: {
            status: this.mapStripeStatus(subscription.status),
            currentPeriodStart: new Date(subscription.current_period_start * 1000),
            currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
            canceledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000) : null
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar suscripción actualizada en Stripe:', error);
    }
  }

  /**
   * Manejar suscripción eliminada en Stripe
   */
  private async handleStripeSubscriptionDeleted(subscription: any) {
    try {
      const { userId } = subscription.metadata;
      
      if (userId) {
        // Actualizar suscripción local
        await prisma.subscription.updateMany({
          where: { userId },
          data: {
            status: 'CANCELED',
            endedAt: new Date()
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar suscripción eliminada en Stripe:', error);
    }
  }

  /**
   * Manejar intento de pago exitoso de Stripe
   */
  private async handleStripePaymentIntentSucceeded(paymentIntent: any) {
    try {
      const { userId, planId } = paymentIntent.metadata;
      
      if (userId && planId) {
        // Crear registro de pago
        await prisma.payment.create({
          data: {
            userId,
            amount: paymentIntent.amount / 100,
            currency: paymentIntent.currency.toUpperCase(),
            status: PaymentStatus.SUCCEEDED,
            paymentMethod: 'STRIPE',
            stripePaymentIntentId: paymentIntent.id,
            description: `Pago único ${planId}`,
            metadata: {
              planId
            }
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar intento de pago exitoso de Stripe:', error);
    }
  }

  /**
   * Manejar intento de pago fallido de Stripe
   */
  private async handleStripePaymentIntentFailed(paymentIntent: any) {
    try {
      const { userId, planId } = paymentIntent.metadata;
      
      if (userId && planId) {
        // Crear registro de pago fallido
        await prisma.payment.create({
          data: {
            userId,
            amount: paymentIntent.amount / 100,
            currency: paymentIntent.currency.toUpperCase(),
            status: PaymentStatus.FAILED,
            paymentMethod: 'STRIPE',
            stripePaymentIntentId: paymentIntent.id,
            description: `Pago fallido ${planId}`,
            failureReason: paymentIntent.last_payment_error?.message || 'Pago fallido',
            metadata: {
              planId
            }
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar intento de pago fallido de Stripe:', error);
    }
  }

  /**
   * Manejar pago de MercadoPago
   */
  private async handleMercadoPagoPayment(payment: any) {
    try {
      const { external_reference, status, transaction_amount, currency_id } = payment;
      
      // Extraer información del external_reference
      const [type, userId, planId] = external_reference.split('_');
      
      if (type === 'sub' && userId && planId) {
        // Es una suscripción
        const paymentStatus = await mercadopagoService.verifyPaymentStatus(payment.id);
        
        // Actualizar suscripción
        await prisma.subscription.updateMany({
          where: {
            userId,
            planId,
            status: 'INCOMPLETE'
          },
          data: {
            status: paymentStatus === PaymentStatus.SUCCEEDED ? 'ACTIVE' : 'INCOMPLETE',
            mercadopagoSubscriptionId: payment.id,
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          }
        });

        // Crear registro de pago
        await prisma.payment.create({
          data: {
            userId,
            amount: transaction_amount,
            currency: currency_id.toUpperCase(),
            status: paymentStatus,
            paymentMethod: 'MERCADOPAGO',
            mercadopagoPaymentId: payment.id,
            description: `Suscripción ${planId}`,
            metadata: {
              paymentId: payment.id,
              planId,
              type: 'subscription'
            }
          }
        });
      } else {
        // Es un pago único
        const paymentStatus = await mercadopagoService.verifyPaymentStatus(payment.id);
        
        // Crear registro de pago
        await prisma.payment.create({
          data: {
            userId: external_reference,
            amount: transaction_amount,
            currency: currency_id.toUpperCase(),
            status: paymentStatus,
            paymentMethod: 'MERCADOPAGO',
            mercadopagoPaymentId: payment.id,
            description: `Pago único`,
            metadata: {
              paymentId: payment.id,
              type: 'one_time'
            }
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar pago de MercadoPago:', error);
    }
  }

  /**
   * Manejar suscripción de MercadoPago
   */
  private async handleMercadoPagoSubscription(subscription: any) {
    try {
      const { external_reference, status, reason } = subscription;
      const [userId, planId] = external_reference.split('_');
      
      if (userId && planId) {
        // Actualizar suscripción local
        await prisma.subscription.updateMany({
          where: {
            userId,
            planId
          },
          data: {
            status: this.mapMercadoPagoStatus(status),
            mercadopagoSubscriptionId: subscription.id,
            metadata: {
              ...subscription.metadata,
              subscriptionId: subscription.id
            }
          }
        });
      }
    } catch (error) {
      console.error('❌ Error al manejar suscripción de MercadoPago:', error);
    }
  }

  /**
   * Mapear estado de Stripe a estado local
   */
  private mapStripeStatus(stripeStatus: string): SubscriptionStatus {
    const statusMap: Record<string, SubscriptionStatus> = {
      'active': 'ACTIVE',
      'trialing': 'TRIALING',
      'past_due': 'PAST_DUE',
      'canceled': 'CANCELED',
      'unpaid': 'UNPAID',
      'incomplete': 'INCOMPLETE',
      'incomplete_expired': 'INCOMPLETE_EXPIRED'
    };

    return statusMap[stripeStatus] || 'INCOMPLETE';
  }

  /**
   * Mapear estado de MercadoPago a estado local
   */
  private mapMercadoPagoStatus(mpStatus: string): SubscriptionStatus {
    const statusMap: Record<string, SubscriptionStatus> = {
      'authorized': 'ACTIVE',
      'pending': 'INCOMPLETE',
      'in_process': 'INCOMPLETE',
      'rejected': 'UNPAID',
      'cancelled': 'CANCELED'
    };

    return statusMap[mpStatus] || 'INCOMPLETE';
  }
}

// Instancia singleton
export const webhookController = new WebhookController();
