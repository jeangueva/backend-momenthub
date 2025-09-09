import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../types';

/**
 * Interfaz para errores personalizados
 */
interface CustomError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string;
  details?: any;
}

/**
 * Clase para errores operacionales
 */
export class OperationalError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public details?: any;

  constructor(message: string, statusCode: number = 500, details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Clase para errores de validación
 */
export class ValidationError extends OperationalError {
  constructor(message: string, details?: any) {
    super(message, 400, details);
  }
}

/**
 * Clase para errores de autenticación
 */
export class AuthenticationError extends OperationalError {
  constructor(message: string = 'No autorizado') {
    super(message, 401);
  }
}

/**
 * Clase para errores de autorización
 */
export class AuthorizationError extends OperationalError {
  constructor(message: string = 'Acceso denegado') {
    super(message, 403);
  }
}

/**
 * Clase para errores de recurso no encontrado
 */
export class NotFoundError extends OperationalError {
  constructor(message: string = 'Recurso no encontrado') {
    super(message, 404);
  }
}

/**
 * Clase para errores de conflicto
 */
export class ConflictError extends OperationalError {
  constructor(message: string = 'Conflicto en la operación') {
    super(message, 409);
  }
}

/**
 * Clase para errores de límite excedido
 */
export class LimitExceededError extends OperationalError {
  constructor(message: string = 'Límite excedido') {
    super(message, 429);
  }
}

/**
 * Middleware principal de manejo de errores
 */
export const errorHandler = (
  error: CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Error interno del servidor';
  let details = undefined;

  // Determinar código de estado y mensaje
  if (error.statusCode) {
    statusCode = error.statusCode;
    message = error.message;
    details = error.details;
  } else if (error.code) {
    // Manejar códigos de error específicos
    switch (error.code) {
      case 'P2002':
        statusCode = 409;
        message = 'Conflicto: El recurso ya existe';
        break;
      case 'P2025':
        statusCode = 404;
        message = 'Recurso no encontrado';
        break;
      case 'P2003':
        statusCode = 400;
        message = 'Referencia inválida en la base de datos';
        break;
      case 'P2014':
        statusCode = 400;
        message = 'Operación inválida en la base de datos';
        break;
      case 'P2017':
        statusCode = 400;
        message = 'Relación inválida en la base de datos';
        break;
      case 'P2021':
        statusCode = 500;
        message = 'Error en la base de datos';
        break;
      case 'P2022':
        statusCode = 500;
        message = 'Error en la base de datos';
        break;
      default:
        statusCode = 500;
        message = error.message || 'Error interno del servidor';
    }
  } else if (error.message) {
    // Errores con mensaje personalizado
    if (error.message.includes('validation failed')) {
      statusCode = 400;
      message = 'Error de validación';
    } else if (error.message.includes('duplicate key')) {
      statusCode = 409;
      message = 'Conflicto: El recurso ya existe';
    } else if (error.message.includes('not found')) {
      statusCode = 404;
      message = 'Recurso no encontrado';
    } else if (error.message.includes('unauthorized')) {
      statusCode = 401;
      message = 'No autorizado';
    } else if (error.message.includes('forbidden')) {
      statusCode = 403;
      message = 'Acceso denegado';
    } else if (error.message.includes('rate limit')) {
      statusCode = 429;
      message = 'Demasiadas solicitudes';
    } else {
      message = error.message;
    }
  }

  // Log del error
  logError(error, req, statusCode);

  // Preparar respuesta
  const response: ApiResponse = {
    success: false,
    error: message
  };

  // Agregar detalles si están disponibles y estamos en desarrollo
  if (details && process.env.NODE_ENV === 'development') {
    response.details = details;
  }

  // Agregar stack trace en desarrollo
  if (process.env.NODE_ENV === 'development' && error.stack) {
    response.stack = error.stack;
  }

  // Agregar información adicional para debugging
  if (process.env.NODE_ENV === 'development') {
    response.debug = {
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method,
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress
    };
  }

  // Enviar respuesta
  res.status(statusCode).json(response);
};

/**
 * Función para loggear errores
 */
function logError(error: CustomError, req: Request, statusCode: number): void {
  const timestamp = new Date().toISOString();
  const method = req.method;
  const path = req.path;
  const ip = req.ip || req.connection.remoteAddress;
  const userAgent = req.get('User-Agent');
  const userId = (req as any).user?.id || 'anonymous';

  // Log estructurado del error
  const errorLog = {
    timestamp,
    level: statusCode >= 500 ? 'ERROR' : 'WARN',
    statusCode,
    method,
    path,
    ip,
    userId,
    userAgent,
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: error.code,
      details: error.details
    }
  };

  // Log en consola
  if (statusCode >= 500) {
    console.error('❌ ERROR:', JSON.stringify(errorLog, null, 2));
  } else {
    console.warn('⚠️  WARNING:', JSON.stringify(errorLog, null, 2));
  }

  // Aquí podrías agregar logging a archivos o servicios externos
  // Por ejemplo: Winston, Bunyan, o servicios como Loggly, Papertrail, etc.
}

/**
 * Middleware para capturar errores asíncronos
 */
export const asyncErrorHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Middleware para manejar errores de validación
 */
export const validationErrorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (error.name === 'ValidationError' || error.name === 'ValidatorError') {
    const details = Object.values(error.errors || {}).map((err: any) => ({
      field: err.path || err.field,
      message: err.message,
      value: err.value
    }));

    const validationError = new ValidationError('Error de validación', details);
    next(validationError);
    return;
  }

  next(error);
};

/**
 * Middleware para manejar errores de JWT
 */
export const jwtErrorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (error.name === 'JsonWebTokenError') {
    const authError = new AuthenticationError('Token inválido');
    next(authError);
    return;
  }

  if (error.name === 'TokenExpiredError') {
    const authError = new AuthenticationError('Token expirado');
    next(authError);
    return;
  }

  if (error.name === 'NotBeforeError') {
    const authError = new AuthenticationError('Token no válido aún');
    next(authError);
    return;
  }

  next(error);
};

/**
 * Middleware para manejar errores de base de datos
 */
export const databaseErrorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Errores de Prisma
  if (error.code && error.code.startsWith('P')) {
    switch (error.code) {
      case 'P2002':
        const conflictError = new ConflictError('El recurso ya existe');
        next(conflictError);
        return;
      case 'P2025':
        const notFoundError = new NotFoundError('Recurso no encontrado');
        next(notFoundError);
        return;
      case 'P2003':
        const validationError = new ValidationError('Referencia inválida');
        next(validationError);
        return;
      default:
        const dbError = new OperationalError('Error de base de datos', 500, error);
        next(dbError);
        return;
    }
  }

  // Errores de PostgreSQL
  if (error.code && error.code.startsWith('23')) {
    const validationError = new ValidationError('Error de validación en la base de datos');
    next(validationError);
    return;
  }

  if (error.code && error.code.startsWith('42')) {
    const validationError = new ValidationError('Error de sintaxis en la base de datos');
    next(validationError);
    return;
  }

  next(error);
};

/**
 * Middleware para manejar errores de archivos
 */
export const fileErrorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (error.code === 'LIMIT_FILE_SIZE') {
    const limitError = new LimitExceededError('Archivo demasiado grande');
    next(limitError);
    return;
  }

  if (error.code === 'LIMIT_FILE_COUNT') {
    const limitError = new LimitExceededError('Demasiados archivos');
    next(limitError);
    return;
  }

  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    const validationError = new ValidationError('Campo de archivo inesperado');
    next(validationError);
    return;
  }

  next(error);
};

/**
 * Middleware para manejar errores de rate limiting
 */
export const rateLimitErrorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (error.status === 429) {
    const limitError = new LimitExceededError('Demasiadas solicitudes. Inténtalo más tarde.');
    next(limitError);
    return;
  }

  next(error);
};

/**
 * Función para crear errores personalizados
 */
export const createError = {
  validation: (message: string, details?: any) => new ValidationError(message, details),
  authentication: (message?: string) => new AuthenticationError(message),
  authorization: (message?: string) => new AuthorizationError(message),
  notFound: (message?: string) => new NotFoundError(message),
  conflict: (message?: string) => new ConflictError(message),
  limitExceeded: (message?: string) => new LimitExceededError(message),
  operational: (message: string, statusCode?: number, details?: any) => 
    new OperationalError(message, statusCode, details)
};
