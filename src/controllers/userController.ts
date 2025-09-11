import { Request, Response } from 'express';
import { prisma } from '../index';

class UserController {
  /**
   * Obtener perfil del usuario
   */
  async getProfile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          avatar: true,
          role: true,
          isEmailVerified: true,
          isPhoneVerified: true,
          createdAt: true,
          lastLoginAt: true,
          subscription: {
            select: {
              id: true,
              status: true,
              currentPeriodStart: true,
              currentPeriodEnd: true,
              plan: {
                select: {
                  name: true,
                  displayName: true,
                  description: true,
                  features: true,
                  maxEvents: true,
                  maxStorageGB: true,
                  maxGuestsPerEvent: true
                }
              }
            }
          }
        }
      });

      if (!user) {
        res.status(404).json({
          success: false,
          error: 'Usuario no encontrado'
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: user
      });

    } catch (error) {
      console.error('❌ Error al obtener perfil:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Actualizar perfil del usuario
   */
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const { firstName, lastName, phone, avatar } = req.body;

      const updatedUser = await prisma.user.update({
        where: { id: req.user.id },
        data: {
          ...(firstName && { firstName }),
          ...(lastName && { lastName }),
          ...(phone && { phone }),
          ...(avatar && { avatar })
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          avatar: true,
          role: true,
          isEmailVerified: true,
          isPhoneVerified: true,
          updatedAt: true
        }
      });

      res.status(200).json({
        success: true,
        message: 'Perfil actualizado exitosamente',
        data: updatedUser
      });

    } catch (error) {
      console.error('❌ Error al actualizar perfil:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener datos del dashboard del usuario
   */
  async getDashboardData(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      // Obtener estadísticas del usuario
      const [
        totalEvents,
        activeEvents,
        totalMedia,
        totalStorageUsed,
        recentEvents,
        recentMedia
      ] = await Promise.all([
        // Total de eventos
        prisma.event.count({
          where: { userId: req.user.id }
        }),
        // Eventos activos
        prisma.event.count({
          where: { 
            userId: req.user.id,
            status: 'ACTIVE'
          }
        }),
        // Total de medios
        prisma.media.count({
          where: {
            event: {
              userId: req.user.id
            }
          }
        }),
        // Almacenamiento total usado
        prisma.event.aggregate({
          where: { userId: req.user.id },
          _sum: { totalStorageUsed: true }
        }),
        // Eventos recientes
        prisma.event.findMany({
          where: { userId: req.user.id },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            name: true,
            category: true,
            status: true,
            totalUploads: true,
            totalViews: true,
            createdAt: true,
            expiresAt: true
          }
        }),
        // Medios recientes
        prisma.media.findMany({
          where: {
            event: {
              userId: req.user.id
            }
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            fileName: true,
            fileType: true,
            thumbnail: true,
            createdAt: true,
            event: {
              select: {
                id: true,
                name: true
              }
            }
          }
        })
      ]);

      // Obtener información de suscripción
      const subscription = await prisma.subscription.findUnique({
        where: { userId: req.user.id },
        select: {
          status: true,
          currentPeriodEnd: true,
          plan: {
            select: {
              name: true,
              displayName: true,
              maxEvents: true,
              maxStorageGB: true
            }
          }
        }
      });

      res.status(200).json({
        success: true,
        data: {
          stats: {
            totalEvents,
            activeEvents,
            totalMedia,
            totalStorageUsed: totalStorageUsed._sum.totalStorageUsed || 0
          },
          subscription,
          recentEvents,
          recentMedia
        }
      });

    } catch (error) {
      console.error('❌ Error al obtener datos del dashboard:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener eventos del usuario
   */
  async getUserEvents(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as string;
      const category = req.query.category as string;

      const skip = (page - 1) * limit;

      // Construir filtros
      const where: any = { userId: req.user.id };
      if (status) where.status = status;
      if (category) where.category = category;

      const [events, total] = await Promise.all([
        prisma.event.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            description: true,
            category: true,
            status: true,
            startDate: true,
            endDate: true,
            totalUploads: true,
            totalViews: true,
            totalDownloads: true,
            totalStorageUsed: true,
            createdAt: true,
            expiresAt: true,
            _count: {
              select: {
                media: true,
                guests: true
              }
            }
          }
        }),
        prisma.event.count({ where })
      ]);

      const totalPages = Math.ceil(total / limit);

      res.status(200).json({
        success: true,
        data: {
          events,
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1
          }
        }
      });

    } catch (error) {
      console.error('❌ Error al obtener eventos del usuario:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener medios del usuario
   */
  async getUserMedia(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const type = req.query.type as string;
      const eventId = req.query.eventId as string;

      const skip = (page - 1) * limit;

      // Construir filtros
      const where: any = {
        event: {
          userId: req.user.id
        }
      };
      if (type) where.fileType = type;
      if (eventId) where.eventId = eventId;

      const [media, total] = await Promise.all([
        prisma.media.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            fileName: true,
            fileType: true,
            fileSize: true,
            thumbnail: true,
            wasabiUrl: true,
            uploadedBy: true,
            views: true,
            downloads: true,
            createdAt: true,
            event: {
              select: {
                id: true,
                name: true
              }
            },
            _count: {
              select: {
                comments: true
              }
            }
          }
        }),
        prisma.media.count({ where })
      ]);

      const totalPages = Math.ceil(total / limit);

      res.status(200).json({
        success: true,
        data: {
          media,
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1
          }
        }
      });

    } catch (error) {
      console.error('❌ Error al obtener medios del usuario:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener estadísticas del usuario
   */
  async getUserStats(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const [
        totalEvents,
        activeEvents,
        expiredEvents,
        totalMedia,
        totalStorageUsed,
        totalViews,
        totalDownloads,
        mediaByType,
        eventsByCategory
      ] = await Promise.all([
        // Total de eventos
        prisma.event.count({
          where: { userId: req.user.id }
        }),
        // Eventos activos
        prisma.event.count({
          where: { 
            userId: req.user.id,
            status: 'ACTIVE'
          }
        }),
        // Eventos expirados
        prisma.event.count({
          where: { 
            userId: req.user.id,
            status: 'EXPIRED'
          }
        }),
        // Total de medios
        prisma.media.count({
          where: {
            event: {
              userId: req.user.id
            }
          }
        }),
        // Almacenamiento total usado
        prisma.event.aggregate({
          where: { userId: req.user.id },
          _sum: { totalStorageUsed: true }
        }),
        // Total de vistas
        prisma.event.aggregate({
          where: { userId: req.user.id },
          _sum: { totalViews: true }
        }),
        // Total de descargas
        prisma.event.aggregate({
          where: { userId: req.user.id },
          _sum: { totalDownloads: true }
        }),
        // Medios por tipo
        prisma.media.groupBy({
          by: ['fileType'],
          where: {
            event: {
              userId: req.user.id
            }
          },
          _count: {
            id: true
          }
        }),
        // Eventos por categoría
        prisma.event.groupBy({
          by: ['category'],
          where: { userId: req.user.id },
          _count: {
            id: true
          }
        })
      ]);

      res.status(200).json({
        success: true,
        data: {
          events: {
            total: totalEvents,
            active: activeEvents,
            expired: expiredEvents
          },
          media: {
            total: totalMedia,
            byType: mediaByType
          },
          storage: {
            used: totalStorageUsed._sum.totalStorageUsed || 0
          },
          engagement: {
            totalViews: totalViews._sum.totalViews || 0,
            totalDownloads: totalDownloads._sum.totalDownloads || 0
          },
          categories: eventsByCategory
        }
      });

    } catch (error) {
      console.error('❌ Error al obtener estadísticas del usuario:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Eliminar cuenta del usuario
   */
  async deleteAccount(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const { password } = req.body;

      if (!password) {
        res.status(400).json({
          success: false,
          error: 'Contraseña requerida para eliminar la cuenta'
        });
        return;
      }

      // Verificar contraseña
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { password: true }
      });

      if (!user) {
        res.status(404).json({
          success: false,
          error: 'Usuario no encontrado'
        });
        return;
      }

      const bcrypt = require('bcryptjs');
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        res.status(400).json({
          success: false,
          error: 'Contraseña incorrecta'
        });
        return;
      }

      // Eliminar usuario (esto eliminará en cascada todos los datos relacionados)
      await prisma.user.delete({
        where: { id: req.user.id }
      });

      res.status(200).json({
        success: true,
        message: 'Cuenta eliminada exitosamente'
      });

    } catch (error) {
      console.error('❌ Error al eliminar cuenta:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}

export const userController = new UserController();
