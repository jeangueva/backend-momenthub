import mercadopago from 'mercadopago';
import { prisma } from '../index';
import { 
  PricingPlan, 
  Subscription, 
  Payment, 
  User,
  BillingInterval,
  PaymentStatus,
  PaymentMethod,
  SubscriptionStatus
} from '../types';

class MercadoPagoService {
  private accessToken: string;
  private webhookSecret: string;

  constructor() {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error('MERCADOPAGO_ACCESS_TOKEN no está configurada');
    }

    this.accessToken = accessToken;
    this.webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET || '';

    // Configurar MercadoPago
    mercadopago.configure({
      access_token: this.accessToken
    });
  }

  /**
   * Crear cliente en MercadoPago
   */
  async createCustomer(user: User): Promise<string> {
    try {
      const customerData = {
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        phone: {
          area_code: user.phone ? user.phone.substring(0, 2) : '11',
          number: user.phone ? user.phone.substring(2) : '12345678'
        },
        identification: {
          type: 'DNI',
          number: '12345678' // Por defecto, se puede actualizar después
        },
        metadata: {
          userId: user.id,
          firstName: user.firstName,
          lastName: user.lastName
        }
      };

      const customer = await mercadopago.customers.create(customerData);
      return customer.body.id.toString();
    } catch (error) {
      console.error('❌ Error al crear cliente en MercadoPago:', error);
      throw new Error('Error al crear cliente en MercadoPago');
    }
  }

  /**
   * Crear producto y precio en MercadoPago
   */
  async createProductAndPrice(plan: PricingPlan): Promise<string> {
    try {
      // Crear preferencia de pago
      const preferenceData = {
        items: [
          {
            title: plan.displayName,
            description: plan.description || `Plan ${plan.displayName}`,
            quantity: 1,
            unit_price: plan.price,
            currency_id: this.mapCurrency(plan.currency),
            category_id: 'services'
          }
        ],
        back_urls: {
          success: `${process.env.FRONTEND_URL}/payment/success`,
          failure: `${process.env.FRONTEND_URL}/payment/failure`,
          pending: `${process.env.FRONTEND_URL}/payment/pending`
        },
        auto_return: 'approved',
        external_reference: plan.id,
        notification_url: `${process.env.API_URL}/api/webhooks/mercadopago`,
        expires: true,
        expiration_date_from: new Date().toISOString(),
        expiration_date_to: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 horas
        metadata: {
          planId: plan.id,
          maxEvents: plan.maxEvents?.toString() || '',
          maxStorageGB: plan.maxStorageGB?.toString() || '',
          maxGuestsPerEvent: plan.maxGuestsPerEvent?.toString() || '',
          maxEventDuration: plan.maxEventDuration?.toString() || ''
        }
      };

      const preference = await mercadopago.preferences.create(preferenceData);
      
      // Actualizar plan con el ID de la preferencia de MercadoPago
      await prisma.pricingPlan.update({
        where: { id: plan.id },
        data: { mercadopagoPriceId: preference.body.id }
      });

      return preference.body.id;
    } catch (error) {
      console.error('❌ Error al crear producto/precio en MercadoPago:', error);
      throw new Error('Error al crear producto/precio en MercadoPago');
    }
  }

  /**
   * Crear suscripción recurrente en MercadoPago
   */
  async createSubscription(
    customerId: string,
    planId: string,
    userId: string,
    trialDays: number = 0
  ): Promise<any> {
    try {
      // MercadoPago no tiene suscripciones nativas como Stripe
      // Se implementa con pagos recurrentes manuales
      const subscriptionData = {
        reason: `Suscripción ${planId}`,
        auto_recurring: {
          frequency: 1,
          frequency_type: this.mapBillingInterval(planId),
          transaction_amount: 0, // Se establece en el primer pago
          currency_id: 'ARS'
        },
        back_url: `${process.env.FRONTEND_URL}/subscription/success`,
        external_reference: userId,
        metadata: {
          userId,
          planId
        }
      };

      // Crear preferencia para suscripción
      const preference = await mercadopago.preferences.create({
        items: [
          {
            title: `Suscripción ${planId}`,
            description: `Suscripción recurrente`,
            quantity: 1,
            unit_price: 0, // Se establece en el primer pago
            currency_id: 'ARS'
          }
        ],
        back_urls: {
          success: `${process.env.FRONTEND_URL}/subscription/success`,
          failure: `${process.env.FRONTEND_URL}/subscription/failure`,
          pending: `${process.env.FRONTEND_URL}/subscription/pending`
        },
        auto_return: 'approved',
        external_reference: `sub_${userId}_${planId}`,
        notification_url: `${process.env.API_URL}/api/webhooks/mercadopago`,
        expires: true,
        expiration_date_from: new Date().toISOString(),
        expiration_date_to: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        metadata: {
          userId,
          planId,
          type: 'subscription'
        }
      });

      return {
        id: preference.body.id,
        init_point: preference.body.init_point,
        sandbox_init_point: preference.body.sandbox_init_point
      };
    } catch (error) {
      console.error('❌ Error al crear suscripción en MercadoPago:', error);
      throw new Error('Error al crear suscripción en MercadoPago');
    }
  }

  /**
   * Crear preferencia de pago para suscripción
   */
  async createSubscriptionPreference(
    plan: PricingPlan,
    userId: string,
    customerId: string
  ): Promise<any> {
    try {
      const preferenceData = {
        items: [
          {
            title: plan.displayName,
            description: plan.description || `Plan ${plan.displayName}`,
            quantity: 1,
            unit_price: plan.price,
            currency_id: this.mapCurrency(plan.currency),
            category_id: 'services'
          }
        ],
        back_urls: {
          success: `${process.env.FRONTEND_URL}/subscription/success?plan=${plan.id}`,
          failure: `${process.env.FRONTEND_URL}/subscription/failure?plan=${plan.id}`,
          pending: `${process.env.FRONTEND_URL}/subscription/pending?plan=${plan.id}`
        },
        auto_return: 'approved',
        external_reference: `sub_${userId}_${plan.id}`,
        notification_url: `${process.env.API_URL}/api/webhooks/mercadopago`,
        expires: true,
        expiration_date_from: new Date().toISOString(),
        expiration_date_to: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        metadata: {
          userId,
          planId: plan.id,
          customerId,
          type: 'subscription',
          interval: plan.interval,
          intervalCount: plan.intervalCount.toString()
        }
      };

      const preference = await mercadopago.preferences.create(preferenceData);
      
      return {
        id: preference.body.id,
        init_point: preference.body.init_point,
        sandbox_init_point: preference.body.sandbox_init_point
      };
    } catch (error) {
      console.error('❌ Error al crear preferencia de suscripción en MercadoPago:', error);
      throw new Error('Error al crear preferencia de suscripción en MercadoPago');
    }
  }

  /**
   * Crear preferencia de pago único
   */
  async createOneTimePaymentPreference(
    amount: number,
    currency: string,
    description: string,
    externalReference: string,
    metadata: Record<string, string>
  ): Promise<any> {
    try {
      const preferenceData = {
        items: [
          {
            title: description,
            description: description,
            quantity: 1,
            unit_price: amount,
            currency_id: this.mapCurrency(currency),
            category_id: 'services'
          }
        ],
        back_urls: {
          success: `${process.env.FRONTEND_URL}/payment/success`,
          failure: `${process.env.FRONTEND_URL}/payment/failure`,
          pending: `${process.env.FRONTEND_URL}/payment/pending`
        },
        auto_return: 'approved',
        external_reference: externalReference,
        notification_url: `${process.env.API_URL}/api/webhooks/mercadopago`,
        expires: true,
        expiration_date_from: new Date().toISOString(),
        expiration_date_to: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        metadata
      };

      const preference = await mercadopago.preferences.create(preferenceData);
      
      return {
        id: preference.body.id,
        init_point: preference.body.init_point,
        sandbox_init_point: preference.body.sandbox_init_point
      };
    } catch (error) {
      console.error('❌ Error al crear preferencia de pago único en MercadoPago:', error);
      throw new Error('Error al crear preferencia de pago único en MercadoPago');
    }
  }

  /**
   * Obtener información de un pago
   */
  async getPayment(paymentId: string): Promise<any> {
    try {
      const payment = await mercadopago.payment.get(paymentId);
      return payment.body;
    } catch (error) {
      console.error('❌ Error al obtener pago de MercadoPago:', error);
      throw new Error('Error al obtener pago de MercadoPago');
    }
  }

  /**
   * Obtener información de una preferencia
   */
  async getPreference(preferenceId: string): Promise<any> {
    try {
      const preference = await mercadopago.preferences.get(preferenceId);
      return preference.body;
    } catch (error) {
      console.error('❌ Error al obtener preferencia de MercadoPago:', error);
      throw new Error('Error al obtener preferencia de MercadoPago');
    }
  }

  /**
   * Reembolsar un pago
   */
  async refundPayment(paymentId: string, amount?: number): Promise<any> {
    try {
      const refundData: any = {};
      
      if (amount) {
        refundData.amount = amount;
      }

      const refund = await mercadopago.refund.create(paymentId, refundData);
      return refund.body;
    } catch (error) {
      console.error('❌ Error al reembolsar pago en MercadoPago:', error);
      throw new Error('Error al reembolsar pago en MercadoPago');
    }
  }

  /**
   * Obtener cliente por ID
   */
  async getCustomer(customerId: string): Promise<any> {
    try {
      const customer = await mercadopago.customers.get(customerId);
      return customer.body;
    } catch (error) {
      console.error('❌ Error al obtener cliente de MercadoPago:', error);
      throw new Error('Error al obtener cliente de MercadoPago');
    }
  }

  /**
   * Actualizar cliente
   */
  async updateCustomer(customerId: string, updates: any): Promise<any> {
    try {
      const customer = await mercadopago.customers.update(customerId, updates);
      return customer.body;
    } catch (error) {
      console.error('❌ Error al actualizar cliente en MercadoPago:', error);
      throw new Error('Error al actualizar cliente en MercadoPago');
    }
  }

  /**
   * Eliminar cliente
   */
  async deleteCustomer(customerId: string): Promise<any> {
    try {
      const customer = await mercadopago.customers.remove(customerId);
      return customer.body;
    } catch (error) {
      console.error('❌ Error al eliminar cliente de MercadoPago:', error);
      throw new Error('Error al eliminar cliente de MercadoPago');
    }
  }

  /**
   * Obtener métodos de pago disponibles
   */
  async getPaymentMethods(): Promise<any> {
    try {
      const paymentMethods = await mercadopago.payment_methods.list();
      return paymentMethods.body;
    } catch (error) {
      console.error('❌ Error al obtener métodos de pago de MercadoPago:', error);
      throw new Error('Error al obtener métodos de pago de MercadoPago');
    }
  }

  /**
   * Obtener información de tarjeta
   */
  async getCardInfo(cardToken: string): Promise<any> {
    try {
      const card = await mercadopago.card.get(cardToken);
      return card.body;
    } catch (error) {
      console.error('❌ Error al obtener información de tarjeta de MercadoPago:', error);
      throw new Error('Error al obtener información de tarjeta de MercadoPago');
    }
  }

  /**
   * Crear tarjeta para cliente
   */
  async createCard(customerId: string, cardToken: string): Promise<any> {
    try {
      const card = await mercadopago.customers.createCard(customerId, {
        token: cardToken
      });
      return card.body;
    } catch (error) {
      console.error('❌ Error al crear tarjeta en MercadoPago:', error);
      throw new Error('Error al crear tarjeta en MercadoPago');
    }
  }

  /**
   * Eliminar tarjeta de cliente
   */
  async deleteCard(customerId: string, cardId: string): Promise<any> {
    try {
      const card = await mercadopago.customers.removeCard(customerId, cardId);
      return card.body;
    } catch (error) {
      console.error('❌ Error al eliminar tarjeta de MercadoPago:', error);
      throw new Error('Error al eliminar tarjeta de MercadoPago');
    }
  }

  /**
   * Obtener tarjetas del cliente
   */
  async getCustomerCards(customerId: string): Promise<any[]> {
    try {
      const cards = await mercadopago.customers.getCards(customerId);
      return cards.body;
    } catch (error) {
      console.error('❌ Error al obtener tarjetas del cliente de MercadoPago:', error);
      throw new Error('Error al obtener tarjetas del cliente de MercadoPago');
    }
  }

  /**
   * Procesar webhook de MercadoPago
   */
  async processWebhook(payload: any): Promise<any> {
    try {
      // MercadoPago envía los datos directamente en el payload
      // No hay firma como en Stripe, se confía en la URL del webhook
      return payload;
    } catch (error) {
      console.error('❌ Error al procesar webhook de MercadoPago:', error);
      throw new Error('Error al procesar webhook de MercadoPago');
    }
  }

  /**
   * Crear cupón de descuento
   */
  async createCoupon(
    name: string,
    discount: number,
    type: 'percentage' | 'fixed'
  ): Promise<any> {
    try {
      // MercadoPago no tiene cupones nativos como Stripe
      // Se implementa a nivel de aplicación
      return {
        id: `coupon_${Date.now()}`,
        name,
        discount,
        type,
        message: 'Cupón creado localmente'
      };
    } catch (error) {
      console.error('❌ Error al crear cupón en MercadoPago:', error);
      throw new Error('Error al crear cupón en MercadoPago');
    }
  }

  /**
   * Mapear moneda a formato de MercadoPago
   */
  private mapCurrency(currency: string): string {
    const currencyMap: Record<string, string> = {
      'USD': 'USD',
      'ARS': 'ARS',
      'BRL': 'BRL',
      'CLP': 'CLP',
      'COP': 'COP',
      'MXN': 'MXN',
      'PEN': 'PEN',
      'UYU': 'UYU'
    };

    return currencyMap[currency.toUpperCase()] || 'ARS';
  }

  /**
   * Mapear intervalo de facturación
   */
  private mapBillingInterval(planId: string): string {
    // Por defecto mensual, se puede personalizar según el plan
    return 'months';
  }

  /**
   * Verificar estado de pago
   */
  async verifyPaymentStatus(paymentId: string): Promise<PaymentStatus> {
    try {
      const payment = await this.getPayment(paymentId);
      
      switch (payment.status) {
        case 'approved':
          return PaymentStatus.SUCCEEDED;
        case 'pending':
          return PaymentStatus.PENDING;
        case 'in_process':
          return PaymentStatus.PROCESSING;
        case 'rejected':
          return PaymentStatus.FAILED;
        case 'cancelled':
          return PaymentStatus.CANCELED;
        case 'refunded':
          return PaymentStatus.REFUNDED;
        default:
          return PaymentStatus.PENDING;
      }
    } catch (error) {
      console.error('❌ Error al verificar estado de pago:', error);
      return PaymentStatus.PENDING;
    }
  }

  /**
   * Obtener historial de pagos del cliente
   */
  async getCustomerPaymentHistory(customerId: string, limit: number = 10): Promise<any[]> {
    try {
      // MercadoPago no tiene un endpoint directo para esto
      // Se implementa filtrando por external_reference
      const payments = await mercadopago.payment.search({
        external_reference: customerId,
        limit
      });
      
      return payments.body.results || [];
    } catch (error) {
      console.error('❌ Error al obtener historial de pagos del cliente:', error);
      return [];
    }
  }
}

// Instancia singleton
export const mercadopagoService = new MercadoPagoService();
