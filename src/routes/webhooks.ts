import { Router } from 'express';
import { webhookController } from '../controllers/webhookController';

const router = Router();

// Webhook de Stripe
router.post('/stripe', webhookController.processStripeWebhook);

// Webhook de MercadoPago
router.post('/mercadopago', webhookController.processMercadoPagoWebhook);

export default router;
