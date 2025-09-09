import { Request, Response } from 'express';
import { prisma } from '../index';
import { wasabiService } from '../services/wasabi';
import { qrCodeService } from '../services/qrCode';
import { 
  CreateCommentRequest,
  UploadMediaRequest,
  ModerationStatus,
  EventStatus
} from '../types';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';

class PublicController {
  /**
   * Obtener información pública de un evento
   */
  async getEventInfo(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;

      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true
        },
        select: {
          id: true,
          name: true,
          description: true,
          category: true,
          startDate: true,
          endDate: true,
          backgroundImage: true,
          buttonText: true,
          buttonColor: true,
          buttonTextColor: true,
          pageTextColor: true,
          allowGuestView: true,
          allowComments: true,
          totalUploads: true,
          totalViews: true,
          expiresAt: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado o no disponible'
        });
        return;
      }

      // Verificar si el evento ha expirado
      if (new Date() > event.expiresAt) {
        res.status(410).json({
          success: false,
          error: 'Este evento ha expirado'
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: event
      });
    } catch (error) {
      console.error('❌ Error al obtener información del evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener galería pública de un evento
   */
  async getEventGallery(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const type = req.query.type as string;

      // Verificar que el evento existe y permite visualización de invitados
      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true,
          allowGuestView: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Galería no disponible para este evento'
        });
        return;
      }

      const skip = (page - 1) * limit;

      // Construir filtros
      const where: any = { 
        eventId,
        moderationStatus: ModerationStatus.APPROVED,
        isProcessed: true
      };
      if (type) where.fileType = type;

      // Obtener medios aprobados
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
            thumbnail: true,
            wasabiUrl: true,
            uploadedBy: true,
            createdAt: true,
            views: true,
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
          event: {
            id: event.id,
            name: event.name,
            description: event.description
          },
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
      console.error('❌ Error al obtener galería del evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener página de subida para un evento
   */
  async getUploadPage(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;

      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true
        },
        select: {
          id: true,
          name: true,
          description: true,
          backgroundImage: true,
          buttonText: true,
          buttonColor: true,
          buttonTextColor: true,
          pageTextColor: true,
          maxGuests: true,
          totalUploads: true,
          expiresAt: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado o no disponible'
        });
        return;
      }

      // Verificar si el evento ha expirado
      if (new Date() > event.expiresAt) {
        res.status(410).json({
          success: false,
          error: 'Este evento ha expirado'
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: event
      });
    } catch (error) {
      console.error('❌ Error al obtener página de subida:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Subir archivos a un evento
   */
  async uploadFiles(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;
      const { uploadedBy, uploadedByPhone, uploadedByEmail, comments } = req.body as UploadMediaRequest;

      // Verificar que el evento existe y está activo
      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado o no disponible'
        });
        return;
      }

      // Verificar si el evento ha expirado
      if (new Date() > event.expiresAt) {
        res.status(410).json({
          success: false,
          error: 'Este evento ha expirado'
        });
        return;
      }

      // Verificar límites del evento
      if (event.totalUploads >= event.maxGuests) {
        res.status(403).json({
          success: false,
          error: 'Se ha alcanzado el límite máximo de subidas para este evento'
        });
        return;
      }

      // Obtener archivos subidos
      const files = req.files as Express.Multer.File[];
      
      if (!files || files.length === 0) {
        res.status(400).json({
          success: false,
          error: 'No se han proporcionado archivos'
        });
        return;
      }

      // Verificar límite de archivos por subida
      const maxFiles = parseInt(process.env.MAX_FILES_PER_UPLOAD || '10');
      if (files.length > maxFiles) {
        res.status(400).json({
          success: false,
          error: `Máximo ${maxFiles} archivos por subida`
        });
        return;
      }

      const uploadedMedia = [];
      const errors = [];

      // Procesar cada archivo
      for (const file of files) {
        try {
          // Validar tipo de archivo
          const allowedImageTypes = process.env.ALLOWED_IMAGE_TYPES?.split(',') || [];
          const allowedVideoTypes = process.env.ALLOWED_VIDEO_TYPES?.split(',') || [];
          const allowedTypes = [...allowedImageTypes, ...allowedVideoTypes];

          if (!allowedTypes.includes(file.mimetype)) {
            errors.push(`Tipo de archivo no permitido: ${file.originalname}`);
            continue;
          }

          // Validar tamaño del archivo
          const maxFileSize = parseInt(process.env.MAX_FILE_SIZE || '104857600'); // 100MB
          if (file.size > maxFileSize) {
            errors.push(`Archivo demasiado grande: ${file.originalname}`);
            continue;
          }

          // Determinar tipo de archivo
          const fileType = file.mimetype.startsWith('image/') ? 'image' : 'video';
          
          // Generar clave única para Wasabi
          const wasabiKey = `events/${eventId}/${fileType}s/${uuidv4()}_${file.originalname}`;

          // Subir archivo a Wasabi
          const uploadResult = await wasabiService.uploadFile(
            file.buffer,
            wasabiKey,
            file.mimetype,
            {
              originalName: file.originalname,
              uploadedBy: uploadedBy || 'Anonymous',
              eventId
            }
          );

          // Procesar imagen si es necesario
          let thumbnailKey = null;
          let width = null;
          let height = null;
          let duration = null;

          if (fileType === 'image') {
            try {
              const image = sharp(file.buffer);
              const metadata = await image.metadata();
              width = metadata.width || null;
              height = metadata.height || null;

              // Generar thumbnail
              const thumbnailBuffer = await image
                .resize(300, 300, { fit: 'cover' })
                .jpeg({ quality: 80 })
                .toBuffer();

              thumbnailKey = `thumbnails/${eventId}/${uuidv4()}_thumb.jpg`;
              await wasabiService.uploadFile(
                thumbnailBuffer,
                thumbnailKey,
                'image/jpeg'
              );
            } catch (error) {
              console.error('Error al procesar imagen:', error);
            }
          }

          // Calcular fecha de expiración del medio
          const mediaExpiresAt = new Date();
          mediaExpiresAt.setDate(mediaExpiresAt.getDate() + 30); // 30 días por defecto

          // Guardar en base de datos
          const media = await prisma.media.create({
            data: {
              fileName: file.originalname,
              originalName: file.originalname,
              fileType,
              mimeType: file.mimetype,
              fileSize: file.size,
              width,
              height,
              duration,
              thumbnail: thumbnailKey,
              wasabiKey: uploadResult.key,
              wasabiUrl: uploadResult.url,
              eventId,
              uploadedBy: uploadedBy || 'Anonymous',
              uploadedByPhone,
              uploadedByEmail,
              expiresAt: mediaExpiresAt
            }
          });

          // Registrar invitado si se proporciona información
          if (uploadedByEmail || uploadedByPhone) {
            await this.registerGuest(eventId, uploadedBy, uploadedByEmail, uploadedByPhone);
          }

          uploadedMedia.push(media);

        } catch (error) {
          console.error(`Error al procesar archivo ${file.originalname}:`, error);
          errors.push(`Error al procesar: ${file.originalname}`);
        }
      }

      // Actualizar contadores del evento
      if (uploadedMedia.length > 0) {
        await prisma.event.update({
          where: { id: eventId },
          data: {
            totalUploads: { increment: uploadedMedia.length }
          }
        });
      }

      // Preparar respuesta
      const response: any = {
        success: true,
        message: `${uploadedMedia.length} archivo(s) subido(s) exitosamente`,
        data: {
          uploaded: uploadedMedia.length,
          media: uploadedMedia
        }
      };

      if (errors.length > 0) {
        response.warnings = errors;
      }

      res.status(200).json(response);

    } catch (error) {
      console.error('❌ Error al subir archivos:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Agregar comentario a un medio
   */
  async addComment(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;
      const { content, authorName, authorEmail, authorPhone, mediaId } = req.body as CreateCommentRequest;

      // Validar datos requeridos
      if (!content || !authorName || !mediaId) {
        res.status(400).json({
          success: false,
          error: 'Faltan campos requeridos'
        });
        return;
      }

      // Verificar que el evento existe y permite comentarios
      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true,
          allowComments: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado o comentarios no permitidos'
        });
        return;
      }

      // Verificar que el medio existe y pertenece al evento
      const media = await prisma.media.findFirst({
        where: {
          id: mediaId,
          eventId,
          moderationStatus: ModerationStatus.APPROVED
        }
      });

      if (!media) {
        res.status(404).json({
          success: false,
          error: 'Medio no encontrado'
        });
        return;
      }

      // Crear comentario
      const comment = await prisma.comment.create({
        data: {
          content,
          authorName,
          authorEmail,
          authorPhone,
          mediaId,
          eventId
        }
      });

      res.status(201).json({
        success: true,
        data: comment,
        message: 'Comentario agregado exitosamente'
      });

    } catch (error) {
      console.error('❌ Error al agregar comentario:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener código QR de un evento
   */
  async getEventQR(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;

      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Generar código QR
      const qrCode = await qrCodeService.generateEventQR(event);

      res.status(200).json({
        success: true,
        data: {
          qrCode: qrCode.dataUrl,
          svg: qrCode.svg
        }
      });

    } catch (error) {
      console.error('❌ Error al generar código QR:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener estadísticas públicas de un evento
   */
  async getEventStats(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.eventId;

      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.ACTIVE,
          isPublic: true
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado'
        });
        return;
      }

      // Obtener estadísticas básicas
      const stats = {
        totalUploads: event.totalUploads,
        totalViews: event.totalViews,
        totalDownloads: event.totalDownloads,
        totalStorageUsed: event.totalStorageUsed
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
   * Registrar invitado en el evento
   */
  private async registerGuest(
    eventId: string,
    name?: string,
    email?: string,
    phone?: string
  ): Promise<void> {
    try {
      if (!email && !phone) return;

      // Verificar si el invitado ya existe
      const existingGuest = await prisma.guest.findFirst({
        where: {
          eventId,
          OR: [
            { email: email || undefined },
            { phone: phone || undefined }
          ]
        }
      });

      if (existingGuest) {
        // Actualizar invitado existente
        await prisma.guest.update({
          where: { id: existingGuest.id },
          data: {
            uploadCount: { increment: 1 },
            lastUploadAt: new Date()
          }
        });
      } else {
        // Crear nuevo invitado
        await prisma.guest.create({
          data: {
            name,
            email,
            phone,
            eventId,
            uploadCount: 1,
            lastUploadAt: new Date()
          }
        });
      }
    } catch (error) {
      console.error('Error al registrar invitado:', error);
    }
  }
}

export const publicController = new PublicController();
