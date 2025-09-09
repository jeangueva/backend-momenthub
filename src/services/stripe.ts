import Stripe from 'stripe';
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

class StripeService {
  private stripe: Stripe;
  private webhookSecret: string;

  constructor() {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      throw new Error('STRIPE_SECRET_KEY no está configurada');
    }

    this.stripe = new Stripe(secretKey, {
      apiVersion: '2024-06-20',
      typescript: true
    });

    this.webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
  }

  /**
   * Crear cliente en Stripe
   */
  async createCustomer(user: User): Promise<string> {
    try {
      const customer = await this.stripe.customers.create({
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        phone: user.phone,
        metadata: {
          userId: user.id,
          firstName: user.firstName,
          lastName: user.lastName
        }
      });

      return customer.id;
    } catch (error) {
      console.error('❌ Error al crear cliente en Stripe:', error);
      throw new Error('Error al crear cliente en Stripe');
    }
  }

  /**
   * Crear producto y precio en Stripe
   */
  async createProductAndPrice(plan: PricingPlan): Promise<string> {
    try {
      // Crear o actualizar producto
      let product = await this.stripe.products.search({
        query: `name:"${plan.displayName}"`
      });

      let productId: string;

      if (product.data.length > 0) {
        productId = product.data[0].id;
        // Actualizar producto existente
        await this.stripe.products.update(productId, {
          description: plan.description || undefined,
          metadata: {
            planId: plan.id,
            maxEvents: plan.maxEvents?.toString() || '',
            maxStorageGB: plan.maxStorageGB?.toString() || '',
            maxGuestsPerEvent: plan.maxGuestsPerEvent?.toString() || '',
            maxEventDuration: plan.maxEventDuration?.toString() || ''
          }
        });
      } else {
        // Crear nuevo producto
        const newProduct = await this.stripe.products.create({
          name: plan.displayName,
          description: plan.description || undefined,
          metadata: {
            planId: plan.id,
            maxEvents: plan.maxEvents?.toString() || '',
            maxStorageGB: plan.maxStorageGB?.toString() || '',
            maxGuestsPerEvent: plan.maxGuestsPerEvent?.toString() || '',
            maxEventDuration: plan.maxEventDuration?.toString() || ''
          }
        });
        productId = newProduct.id;
      }

      // Crear precio
      const price = await this.stripe.prices.create({
        product: productId,
        unit_amount: Math.round(plan.price * 100), // Stripe usa centavos
        currency: plan.currency.toLowerCase(),
        recurring: {
          interval: plan.interval.toLowerCase() as 'month' | 'year',
          interval_count: plan.intervalCount
        },
        metadata: {
          planId: plan.id
        }
      });

      // Actualizar plan con el ID del precio de Stripe
      await prisma.pricingPlan.update({
        where: { id: plan.id },
        data: { stripePriceId: price.id }
      });

      return price.id;
    } catch (error) {
      console.error('❌ Error al crear producto/precio en Stripe:', error);
      throw new Error('Error al crear producto/precio en Stripe');
    }
  }

  /**
   * Crear suscripción en Stripe
   */
  async createSubscription(
    customerId: string,
    priceId: string,
    userId: string,
    trialDays: number = 0
  ): Promise<Stripe.Subscription> {
    try {
      const subscriptionData: Stripe.SubscriptionCreateParams = {
        customer: customerId,
        items: [{ price: priceId }],
        metadata: {
          userId
        },
        payment_behavior: 'default_incomplete',
        payment_settings: { save_default_payment_method: 'on_subscription' },
        expand: ['latest_invoice.payment_intent']
      };

      if (trialDays > 0) {
        subscriptionData.trial_period_days = trialDays;
      }

      const subscription = await this.stripe.subscriptions.create(subscriptionData);
      return subscription;
    } catch (error) {
      console.error('❌ Error al crear suscripción en Stripe:', error);
      throw new Error('Error al crear suscripción en Stripe');
    }
  }

  /**
   * Cancelar suscripción en Stripe
   */
  async cancelSubscription(subscriptionId: string, cancelAtPeriodEnd: boolean = true): Promise<Stripe.Subscription> {
    try {
      if (cancelAtPeriodEnd) {
        return await this.stripe.subscriptions.update(subscriptionId, {
          cancel_at_period_end: true
        });
      } else {
        return await this.stripe.subscriptions.cancel(subscriptionId);
      }
    } catch (error) {
      console.error('❌ Error al cancelar suscripción en Stripe:', error);
      throw new Error('Error al cancelar suscripción en Stripe');
    }
  }

  /**
   * Reactivar suscripción cancelada
   */
  async reactivateSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    try {
      return await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: false
      });
    } catch (error) {
      console.error('❌ Error al reactivar suscripción en Stripe:', error);
      throw new Error('Error al reactivar suscripción en Stripe');
    }
  }

  /**
   * Obtener suscripción de Stripe
   */
  async getSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    try {
      return await this.stripe.subscriptions.retrieve(subscriptionId);
    } catch (error) {
      console.error('❌ Error al obtener suscripción de Stripe:', error);
      throw new Error('Error al obtener suscripción de Stripe');
    }
  }

  /**
   * Crear intento de pago
   */
  async createPaymentIntent(
    amount: number,
    currency: string,
    customerId: string,
    metadata: Record<string, string>
  ): Promise<Stripe.PaymentIntent> {
    try {
      return await this.stripe.paymentIntents.create({
        amount: Math.round(amount * 100),
        currency: currency.toLowerCase(),
        customer: customerId,
        metadata,
        automatic_payment_methods: {
          enabled: true
        }
      });
    } catch (error) {
      console.error('❌ Error al crear intento de pago en Stripe:', error);
      throw new Error('Error al crear intento de pago en Stripe');
    }
  }

  /**
   * Confirmar pago
   */
  async confirmPayment(paymentIntentId: string): Promise<Stripe.PaymentIntent> {
    try {
      return await this.stripe.paymentIntents.confirm(paymentIntentId);
    } catch (error) {
      console.error('❌ Error al confirmar pago en Stripe:', error);
      throw new Error('Error al confirmar pago en Stripe');
    }
  }

  /**
   * Reembolsar pago
   */
  async refundPayment(paymentIntentId: string, amount?: number): Promise<Stripe.Refund> {
    try {
      const refundData: Stripe.RefundCreateParams = {
        payment_intent: paymentIntentId
      };

      if (amount) {
        refundData.amount = Math.round(amount * 100);
      }

      return await this.stripe.refunds.create(refundData);
    } catch (error) {
      console.error('❌ Error al reembolsar pago en Stripe:', error);
      throw new Error('Error al reembolsar pago en Stripe');
    }
  }

  /**
   * Crear método de pago
   */
  async createPaymentMethod(
    type: 'card',
    card: {
      number: string;
      exp_month: number;
      exp_year: number;
      cvc: string;
    }
  ): Promise<Stripe.PaymentMethod> {
    try {
      return await this.stripe.paymentMethods.create({
        type,
        card
      });
    } catch (error) {
      console.error('❌ Error al crear método de pago en Stripe:', error);
      throw new Error('Error al crear método de pago en Stripe');
    }
  }

  /**
   * Adjuntar método de pago a cliente
   */
  async attachPaymentMethodToCustomer(
    paymentMethodId: string,
    customerId: string
  ): Promise<Stripe.PaymentMethod> {
    try {
      return await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId
      });
    } catch (error) {
      console.error('❌ Error al adjuntar método de pago al cliente:', error);
      throw new Error('Error al adjuntar método de pago al cliente');
    }
  }

  /**
   * Obtener métodos de pago del cliente
   */
  async getCustomerPaymentMethods(customerId: string): Promise<Stripe.PaymentMethod[]> {
    try {
      const paymentMethods = await this.stripe.paymentMethods.list({
        customer: customerId,
        type: 'card'
      });
      return paymentMethods.data;
    } catch (error) {
      console.error('❌ Error al obtener métodos de pago del cliente:', error);
      throw new Error('Error al obtener métodos de pago del cliente');
    }
  }

  /**
   * Eliminar método de pago
   */
  async detachPaymentMethod(paymentMethodId: string): Promise<Stripe.PaymentMethod> {
    try {
      return await this.stripe.paymentMethods.detach(paymentMethodId);
    } catch (error) {
      console.error('❌ Error al eliminar método de pago:', error);
      throw new Error('Error al eliminar método de pago');
    }
  }

  /**
   * Crear checkout session para suscripción
   */
  async createCheckoutSession(
    priceId: string,
    customerId: string,
    successUrl: string,
    cancelUrl: string,
    metadata: Record<string, string>
  ): Promise<Stripe.Checkout.Session> {
    try {
      return await this.stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [
          {
            price: priceId,
            quantity: 1
          }
        ],
        mode: 'subscription',
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata,
        allow_promotion_codes: true,
        billing_address_collection: 'auto',
        customer_update: {
          address: 'auto',
          name: 'auto'
        }
      });
    } catch (error) {
      console.error('❌ Error al crear sesión de checkout en Stripe:', error);
      throw new Error('Error al crear sesión de checkout en Stripe');
    }
  }

  /**
   * Crear portal de facturación para el cliente
   */
  async createBillingPortalSession(
    customerId: string,
    returnUrl: string
  ): Promise<Stripe.BillingPortal.Session> {
    try {
      return await this.stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl
      });
    } catch (error) {
      console.error('❌ Error al crear sesión del portal de facturación:', error);
      throw new Error('Error al crear sesión del portal de facturación');
    }
  }

  /**
   * Procesar webhook de Stripe
   */
  async processWebhook(
    payload: string | Buffer,
    signature: string
  ): Promise<Stripe.Event> {
    try {
      if (!this.webhookSecret) {
        throw new Error('Webhook secret no configurado');
      }

      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.webhookSecret
      );

      return event;
    } catch (error) {
      console.error('❌ Error al procesar webhook de Stripe:', error);
      throw new Error('Error al procesar webhook de Stripe');
    }
  }

  /**
   * Obtener cliente de Stripe
   */
  async getCustomer(customerId: string): Promise<Stripe.Customer> {
    try {
      return await this.stripe.customers.retrieve(customerId) as Stripe.Customer;
    } catch (error) {
      console.error('❌ Error al obtener cliente de Stripe:', error);
      throw new Error('Error al obtener cliente de Stripe');
    }
  }

  /**
   * Actualizar cliente en Stripe
   */
  async updateCustomer(
    customerId: string,
    updates: Partial<Stripe.CustomerUpdateParams>
  ): Promise<Stripe.Customer> {
    try {
      return await this.stripe.customers.update(customerId, updates);
    } catch (error) {
      console.error('❌ Error al actualizar cliente en Stripe:', error);
      throw new Error('Error al actualizar cliente en Stripe');
    }
  }

  /**
   * Eliminar cliente de Stripe
   */
  async deleteCustomer(customerId: string): Promise<Stripe.DeletedCustomer> {
    try {
      return await this.stripe.customers.del(customerId);
    } catch (error) {
      console.error('❌ Error al eliminar cliente de Stripe:', error);
      throw new Error('Error al eliminar cliente de Stripe');
    }
  }

  /**
   * Obtener facturas del cliente
   */
  async getCustomerInvoices(customerId: string, limit: number = 10): Promise<Stripe.Invoice[]> {
    try {
      const invoices = await this.stripe.invoices.list({
        customer: customerId,
        limit
      });
      return invoices.data;
    } catch (error) {
      console.error('❌ Error al obtener facturas del cliente:', error);
      throw new Error('Error al obtener facturas del cliente');
    }
  }

  /**
   * Obtener factura específica
   */
  async getInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    try {
      return await this.stripe.invoices.retrieve(invoiceId);
    } catch (error) {
      console.error('❌ Error al obtener factura:', error);
      throw new Error('Error al obtener factura');
    }
  }

  /**
   * Crear cupón de descuento
   */
  async createCoupon(
    name: string,
    percentOff: number,
    duration: 'once' | 'repeating' | 'forever',
    durationInMonths?: number
  ): Promise<Stripe.Coupon> {
    try {
      const couponData: Stripe.CouponCreateParams = {
        name,
        percent_off: percentOff,
        duration
      };

      if (duration === 'repeating' && durationInMonths) {
        couponData.duration_in_months = durationInMonths;
      }

      return await this.stripe.coupons.create(couponData);
    } catch (error) {
      console.error('❌ Error al crear cupón en Stripe:', error);
      throw new Error('Error al crear cupón en Stripe');
    }
  }

  /**
   * Obtener cupón por ID
   */
  async getCoupon(couponId: string): Promise<Stripe.Coupon> {
    try {
      return await this.stripe.coupons.retrieve(couponId);
    } catch (error) {
      console.error('❌ Error al obtener cupón:', error);
      throw new Error('Error al obtener cupón');
    }
  }
}

// Instancia singleton
export const stripeService = new StripeService();
