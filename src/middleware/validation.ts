import { Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';

/**
 * Validar datos de suscripción
 */
export const validateSubscription = [
  body('planId')
    .isString()
    .notEmpty()
    .withMessage('ID del plan es requerido'),
  
  body('paymentMethod')
    .isIn(['STRIPE', 'MERCADOPAGO'])
    .withMessage('Método de pago debe ser STRIPE o MERCADOPAGO'),
  
  body('trialDays')
    .optional()
    .isInt({ min: 0, max: 30 })
    .withMessage('Días de prueba deben estar entre 0 y 30'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de plan de precios
 */
export const validatePricingPlan = [
  body('name')
    .isString()
    .notEmpty()
    .withMessage('Nombre del plan es requerido'),
  
  body('displayName')
    .isString()
    .notEmpty()
    .withMessage('Nombre de visualización es requerido'),
  
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Precio debe ser un número positivo'),
  
  body('currency')
    .isString()
    .isLength({ min: 3, max: 3 })
    .withMessage('Moneda debe tener 3 caracteres (ej: USD, ARS)'),
  
  body('interval')
    .isIn(['MONTH', 'YEAR'])
    .withMessage('Intervalo debe ser MONTH o YEAR'),
  
  body('intervalCount')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('Conteo de intervalo debe estar entre 1 y 12'),
  
  body('features')
    .isArray()
    .withMessage('Características deben ser un array'),
  
  body('maxEvents')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Máximo de eventos debe ser un número positivo'),
  
  body('maxStorageGB')
    .optional()
    .isFloat({ min: 0.1 })
    .withMessage('Almacenamiento máximo debe ser un número positivo'),
  
  body('maxGuestsPerEvent')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Máximo de invitados por evento debe ser un número positivo'),
  
  body('maxEventDuration')
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage('Duración máxima del evento debe estar entre 1 y 365 días'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de cambio de plan
 */
export const validatePlanChange = [
  body('newPlanId')
    .isString()
    .notEmpty()
    .withMessage('ID del nuevo plan es requerido'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de cancelación de suscripción
 */
export const validateSubscriptionCancellation = [
  body('cancelAtPeriodEnd')
    .optional()
    .isBoolean()
    .withMessage('cancelAtPeriodEnd debe ser un booleano'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de pago único
 */
export const validateOneTimePayment = [
  body('amount')
    .isFloat({ min: 0.01 })
    .withMessage('Monto debe ser un número positivo mayor a 0'),
  
  body('currency')
    .isString()
    .isLength({ min: 3, max: 3 })
    .withMessage('Moneda debe tener 3 caracteres'),
  
  body('description')
    .isString()
    .notEmpty()
    .withMessage('Descripción del pago es requerida'),
  
  body('paymentMethod')
    .isIn(['STRIPE', 'MERCADOPAGO'])
    .withMessage('Método de pago debe ser STRIPE o MERCADOPAGO'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de método de pago
 */
export const validatePaymentMethod = [
  body('type')
    .isIn(['card'])
    .withMessage('Tipo de método de pago debe ser "card"'),
  
  body('card.number')
    .isString()
    .isLength({ min: 13, max: 19 })
    .withMessage('Número de tarjeta debe tener entre 13 y 19 dígitos'),
  
  body('card.exp_month')
    .isInt({ min: 1, max: 12 })
    .withMessage('Mes de expiración debe estar entre 1 y 12'),
  
  body('card.exp_year')
    .isInt({ min: new Date().getFullYear() })
    .withMessage('Año de expiración debe ser futuro'),
  
  body('card.cvc')
    .isString()
    .isLength({ min: 3, max: 4 })
    .withMessage('CVC debe tener entre 3 y 4 dígitos'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de cupón
 */
export const validateCoupon = [
  body('name')
    .isString()
    .notEmpty()
    .withMessage('Nombre del cupón es requerido'),
  
  body('discount')
    .isFloat({ min: 0.01 })
    .withMessage('Descuento debe ser un número positivo'),
  
  body('type')
    .isIn(['percentage', 'fixed'])
    .withMessage('Tipo de descuento debe ser "percentage" o "fixed"'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de filtros de paginación
 */
export const validatePagination = [
  body('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Página debe ser un número positivo'),
  
  body('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Límite debe estar entre 1 y 100'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];

/**
 * Validar datos de búsqueda
 */
export const validateSearch = [
  body('query')
    .isString()
    .notEmpty()
    .withMessage('Término de búsqueda es requerido'),
  
  body('filters')
    .optional()
    .isObject()
    .withMessage('Filtros deben ser un objeto'),
  
  (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Datos de validación incorrectos',
        errors: errors.array()
      });
    }
    next();
  }
];
