import { Router } from 'express';
import { subscriptionController } from '../controllers/subscriptionController';
import { authMiddleware, authorizeRoles } from '../middleware/auth';
import { validateSubscription } from '../middleware/validation';

const router = Router();

// Rutas públicas para planes de precios
router.get('/plans', subscriptionController.getPricingPlans);
router.get('/plans/:id', subscriptionController.getPricingPlan);

// Rutas protegidas para usuarios autenticados
router.use(authMiddleware);

// Suscripciones del usuario
router.get('/my-subscription', subscriptionController.getUserSubscription);
router.post('/create', validateSubscription, subscriptionController.createSubscription);
router.patch('/cancel', subscriptionController.cancelSubscription);
router.patch('/reactivate', subscriptionController.reactivateSubscription);
router.patch('/change-plan', subscriptionController.changeSubscriptionPlan);
router.get('/payment-history', subscriptionController.getUserPaymentHistory);
router.get('/payment-methods', subscriptionController.getUserPaymentMethods);

// Rutas de administración (solo admin)
router.use(authorizeRoles(['ADMIN']));

// Gestión de planes de precios
router.post('/plans', subscriptionController.createPricingPlan);
router.put('/plans/:id', subscriptionController.updatePricingPlan);
router.delete('/plans/:id', subscriptionController.deletePricingPlan);

// Estadísticas de suscripciones
router.get('/stats', subscriptionController.getSubscriptionStats);

export default router;
