import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';

// Extender la interfaz Request para incluir el usuario
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

/**
 * Middleware de autenticación JWT
 */
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Obtener token del header Authorization
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: 'Token de acceso requerido'
      });
      return;
    }

    const token = authHeader.substring(7); // Remover 'Bearer ' del inicio

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Token de acceso requerido'
      });
      return;
    }

    try {
      // Verificar y decodificar el token
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
      
      // Verificar que el usuario existe en la base de datos
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true
        }
      });

      if (!user) {
        res.status(401).json({
          success: false,
          error: 'Usuario no encontrado'
        });
        return;
      }

      if (!user.isActive) {
        res.status(401).json({
          success: false,
          error: 'Usuario desactivado'
        });
        return;
      }

      // Agregar información del usuario a la request
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role
      };

      next();
    } catch (jwtError) {
      if (jwtError instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          error: 'Token expirado'
        });
        return;
      }

      if (jwtError instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
          success: false,
          error: 'Token inválido'
        });
        return;
      }

      throw jwtError;
    }
  } catch (error) {
    console.error('❌ Error en middleware de autenticación:', error);
    res.status(500).json({
      success: false,
      error: 'Error interno del servidor'
    });
  }
};

/**
 * Middleware de autorización por roles
 */
export const authorizeRoles = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'No autorizado'
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: 'Acceso denegado. Permisos insuficientes'
      });
      return;
    }

    next();
  };
};

/**
 * Middleware para verificar propiedad del recurso
 */
export const checkResourceOwnership = (resourceType: 'event' | 'media' | 'comment') => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const resourceId = req.params.id || req.params.eventId || req.params.mediaId;
      
      if (!resourceId) {
        res.status(400).json({
          success: false,
          error: 'ID del recurso requerido'
        });
        return;
      }

      let resource;

      switch (resourceType) {
        case 'event':
          resource = await prisma.event.findFirst({
            where: {
              id: resourceId,
              userId: req.user.id
            }
          });
          break;

        case 'media':
          resource = await prisma.media.findFirst({
            where: {
              id: resourceId,
              event: {
                userId: req.user.id
              }
            }
          });
          break;

        case 'comment':
          resource = await prisma.comment.findFirst({
            where: {
              id: resourceId,
              event: {
                userId: req.user.id
              }
            }
          });
          break;

        default:
          res.status(400).json({
            success: false,
            error: 'Tipo de recurso inválido'
          });
          return;
      }

      if (!resource) {
        res.status(404).json({
          success: false,
          error: 'Recurso no encontrado o no tienes permisos para acceder'
        });
        return;
      }

      next();
    } catch (error) {
      console.error('❌ Error en verificación de propiedad:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  };
};

/**
 * Middleware para verificar límites del plan de suscripción
 */
export const checkSubscriptionLimits = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'No autorizado'
      });
      return;
    }

    // Obtener información de la suscripción del usuario
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { subscription: true }
    });

    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Usuario no encontrado'
      });
      return;
    }

    // Verificar límites según el plan
    if (user.subscription) {
      const { plan, status } = user.subscription;
      
      if (status !== 'ACTIVE' && status !== 'TRIALING') {
        res.status(403).json({
          success: false,
          error: 'Suscripción inactiva. Por favor, actualiza tu plan'
        });
        return;
      }

      // Aquí puedes agregar lógica adicional para verificar límites específicos del plan
      // Por ejemplo, número máximo de eventos, almacenamiento, etc.
    }

    next();
  } catch (error) {
    console.error('❌ Error en verificación de límites de suscripción:', error);
    res.status(500).json({
      success: false,
      error: 'Error interno del servidor'
    });
  }
};

/**
 * Middleware para verificar si el usuario es propietario o admin
 */
export const checkOwnershipOrAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'No autorizado'
      });
      return;
    }

    // Los administradores pueden acceder a todo
    if (req.user.role === 'ADMIN') {
      next();
      return;
    }

    // Los moderadores pueden acceder a recursos moderados
    if (req.user.role === 'MODERATOR') {
      // Aquí puedes agregar lógica específica para moderadores
      next();
      return;
    }

    // Para usuarios normales, verificar propiedad
    next();
  } catch (error) {
    console.error('❌ Error en verificación de permisos:', error);
    res.status(500).json({
      success: false,
      error: 'Error interno del servidor'
    });
  }
};
