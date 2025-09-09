import { Request, Response } from 'express';
import { prisma } from '../index';
import { qrCodeService } from '../services/qrCode';
import { wasabiService } from '../services/wasabi';
import { 
  CreateEventRequest, 
  UpdateEventRequest, 
  Event, 
  EventCategory,
  EventStatus,
  ApiResponse,
  PaginationInfo 
} from '../types';
import { v4 as uuidv4 } from 'uuid';

class EventController {
  /**
   * Crear un nuevo evento
   */
  async createEvent(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventData: CreateEventRequest = req.body;

      // Validar datos del evento
      if (!eventData.name || !eventData.category || !eventData.startDate || !eventData.endDate) {
        res.status(400).json({
          success: false,
          error: 'Faltan campos requeridos'
        });
        return;
      }

      // Verificar límites del plan de suscripción
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { subscription: true }
      });

      if (!user) {
        res.status(404).json({
          success: false,
          error: 'Usuario no encontrado'
        });
        return;
      }

      // Generar URL pública y código QR únicos
      const publicUrl = `${process.env.API_URL}/api/public/event/${uuidv4()}`;
      const qrCode = await qrCodeService.generateEventQR({
        id: '',
        name: eventData.name,
        publicUrl,
        category: eventData.category,
        startDate: new Date(eventData.startDate),
        endDate: new Date(eventData.endDate),
        duration: eventData.duration,
        isPublic: eventData.isPublic ?? true,
        allowGuestView: eventData.allowGuestView ?? false,
        allowComments: eventData.allowComments ?? true,
        maxGuests: eventData.maxGuests ?? 1000,
        maxStorageGB: eventData.maxStorageGB ?? 5.0,
        customDomain: eventData.customDomain,
        backgroundImage: eventData.backgroundImage,
        buttonText: eventData.buttonText ?? 'Upload Media',
        buttonColor: eventData.buttonColor ?? '#e12e2f',
        buttonTextColor: eventData.buttonTextColor ?? '#ffffff',
        pageTextColor: eventData.pageTextColor ?? '#ffffff',
        qrCode: '',
        status: EventStatus.ACTIVE,
        totalStorageUsed: 0,
        totalUploads: 0,
        totalViews: 0,
        totalDownloads: 0,
        userId: '',
        createdAt: new Date(),
        updatedAt: new Date(),
        expiresAt: new Date()
      });

      // Calcular fecha de expiración
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + (eventData.duration || 30));

      // Crear el evento en la base de datos
      const event = await prisma.event.create({
        data: {
          name: eventData.name,
          description: eventData.description,
          category: eventData.category,
          startDate: new Date(eventData.startDate),
          endDate: new Date(eventData.endDate),
          duration: eventData.duration || 30,
          isPublic: eventData.isPublic ?? true,
          allowGuestView: eventData.allowGuestView ?? false,
          allowComments: eventData.allowComments ?? true,
          maxGuests: eventData.maxGuests ?? 1000,
          maxStorageGB: eventData.maxStorageGB ?? 5.0,
          customDomain: eventData.customDomain,
          backgroundImage: eventData.backgroundImage,
          buttonText: eventData.buttonText ?? 'Upload Media',
          buttonColor: eventData.buttonColor ?? '#e12e2f',
          buttonTextColor: eventData.buttonTextColor ?? '#ffffff',
          pageTextColor: eventData.pageTextColor ?? '#ffffff',
          qrCode: qrCode.dataUrl,
          publicUrl,
          status: EventStatus.ACTIVE,
          userId,
          expiresAt
        }
      });

      res.status(201).json({
        success: true,
        data: event,
        message: 'Evento creado exitosamente'
      });
    } catch (error) {
      console.error('❌ Error al crear evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener todos los eventos del usuario
   */
  async getUserEvents(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as EventStatus;
      const category = req.query.category as EventCategory;

      const skip = (page - 1) * limit;

      // Construir filtros
      const where: any = { userId };
      if (status) where.status = status;
      if (category) where.category = category;

      // Obtener eventos con paginación
      const [events, total] = await Promise.all([
        prisma.event.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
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

      const pagination: PaginationInfo = {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      };

      res.status(200).json({
        success: true,
        data: events,
        pagination
      });
    } catch (error) {
      console.error('❌ Error al obtener eventos:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener un evento específico
   */
  async getEvent(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.id;

      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId
        },
        include: {
          _count: {
            select: {
              media: true,
              guests: true,
              comments: true
            }
          },
          media: {
            take: 10,
            orderBy: { createdAt: 'desc' }
          }
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: event
      });
    } catch (error) {
      console.error('❌ Error al obtener evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Actualizar un evento
   */
  async updateEvent(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.id;
      const updateData: UpdateEventRequest = req.body;

      // Verificar que el evento existe y pertenece al usuario
      const existingEvent = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId
        }
      });

      if (!existingEvent) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Actualizar el evento
      const updatedEvent = await prisma.event.update({
        where: { id: eventId },
        data: updateData
      });

      res.status(200).json({
        success: true,
        data: updatedEvent,
        message: 'Evento actualizado exitosamente'
      });
    } catch (error) {
      console.error('❌ Error al actualizar evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Eliminar un evento
   */
  async deleteEvent(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.id;

      // Verificar que el evento existe y pertenece al usuario
      const existingEvent = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId
        },
        include: {
          media: true
        }
      });

      if (!existingEvent) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Eliminar archivos de Wasabi
      for (const media of existingEvent.media) {
        try {
          await wasabiService.deleteFile(media.wasabiKey);
        } catch (error) {
          console.error(`Error al eliminar archivo de Wasabi: ${media.wasabiKey}`, error);
        }
      }

      // Eliminar el evento (esto también eliminará media, comentarios y invitados por CASCADE)
      await prisma.event.delete({
        where: { id: eventId }
      });

      res.status(200).json({
        success: true,
        message: 'Evento eliminado exitosamente'
      });
    } catch (error) {
      console.error('❌ Error al eliminar evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener estadísticas del evento
   */
  async getEventStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.id;

      // Verificar que el evento existe y pertenece al usuario
      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Obtener estadísticas
      const [totalUploads, totalViews, totalDownloads, totalStorageUsed, recentUploads, topMedia] = await Promise.all([
        prisma.media.count({ where: { eventId } }),
        prisma.media.aggregate({
          where: { eventId },
          _sum: { views: true }
        }),
        prisma.media.aggregate({
          where: { eventId },
          _sum: { downloads: true }
        }),
        prisma.media.aggregate({
          where: { eventId },
          _sum: { fileSize: true }
        }),
        prisma.media.findMany({
          where: { eventId },
          take: 10,
          orderBy: { createdAt: 'desc' }
        }),
        prisma.media.findMany({
          where: { eventId },
          take: 10,
          orderBy: { views: 'desc' }
        })
      ]);

      const stats = {
        totalUploads,
        totalViews: totalViews._sum.views || 0,
        totalDownloads: totalDownloads._sum.downloads || 0,
        totalStorageUsed: (totalStorageUsed._sum.fileSize || 0) / (1024 * 1024 * 1024), // Convertir a GB
        recentUploads,
        topMedia
      };

      res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('❌ Error al obtener estadísticas del evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Pausar/activar un evento
   */
  async toggleEventStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.id;
      const { status } = req.body;

      if (!status || !Object.values(EventStatus).includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Estado inválido'
        });
        return;
      }

      // Verificar que el evento existe y pertenece al usuario
      const existingEvent = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId
        }
      });

      if (!existingEvent) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Actualizar el estado
      const updatedEvent = await prisma.event.update({
        where: { id: eventId },
        data: { status }
      });

      res.status(200).json({
        success: true,
        data: updatedEvent,
        message: `Evento ${status === EventStatus.ACTIVE ? 'activado' : 'pausado'} exitosamente`
      });
    } catch (error) {
      console.error('❌ Error al cambiar estado del evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Regenerar código QR del evento
   */
  async regenerateQRCode(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.id;

      // Verificar que el evento existe y pertenece al usuario
      const existingEvent = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId
        }
      });

      if (!existingEvent) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Generar nuevo código QR
      const newQRCode = await qrCodeService.generateEventQR(existingEvent);

      // Actualizar el evento
      const updatedEvent = await prisma.event.update({
        where: { id: eventId },
        data: { qrCode: newQRCode.dataUrl }
      });

      res.status(200).json({
        success: true,
        data: {
          qrCode: newQRCode.dataUrl,
          svg: newQRCode.svg
        },
        message: 'Código QR regenerado exitosamente'
      });
    } catch (error) {
      console.error('❌ Error al regenerar código QR:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}

export const eventController = new EventController();
