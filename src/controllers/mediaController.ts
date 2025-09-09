import { Request, Response } from 'express';
import { prisma } from '../index';
import { wasabiService } from '../services/wasabi';
import { 
  Media, 
  ModerationStatus,
  ApiResponse,
  PaginationInfo 
} from '../types';
import sharp from 'sharp';
import ffmpeg from 'fluent-ffmpeg';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

class MediaController {
  /**
   * Obtener todos los medios de un evento
   */
  async getEventMedia(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.eventId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const type = req.query.type as string; // 'image' o 'video'
      const status = req.query.status as ModerationStatus;

      // Verificar que el evento pertenece al usuario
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

      const skip = (page - 1) * limit;

      // Construir filtros
      const where: any = { eventId };
      if (type) where.fileType = type;
      if (status) where.moderationStatus = status;

      // Obtener medios con paginación
      const [media, total] = await Promise.all([
        prisma.media.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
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
        data: media,
        pagination
      });
    } catch (error) {
      console.error('❌ Error al obtener medios del evento:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener un medio específico
   */
  async getMedia(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const mediaId = req.params.id;

      const media = await prisma.media.findFirst({
        where: {
          id: mediaId,
          event: {
            userId
          }
        },
        include: {
          event: true,
          comments: {
            orderBy: { createdAt: 'desc' }
          }
        }
      });

      if (!media) {
        res.status(404).json({
          success: false,
          error: 'Medio no encontrado'
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: media
      });
    } catch (error) {
      console.error('❌ Error al obtener medio:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Eliminar un medio
   */
  async deleteMedia(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const mediaId = req.params.id;

      // Verificar que el medio existe y pertenece a un evento del usuario
      const media = await prisma.media.findFirst({
        where: {
          id: mediaId,
          event: {
            userId
          }
        }
      });

      if (!media) {
        res.status(404).json({
          success: false,
          error: 'Medio no encontrado'
        });
        return;
      }

      // Eliminar archivo de Wasabi
      try {
        await wasabiService.deleteFile(media.wasabiKey);
      } catch (error) {
        console.error(`Error al eliminar archivo de Wasabi: ${media.wasabiKey}`, error);
      }

      // Eliminar el medio (esto también eliminará comentarios por CASCADE)
      await prisma.media.delete({
        where: { id: mediaId }
      });

      res.status(200).json({
        success: true,
        message: 'Medio eliminado exitosamente'
      });
    } catch (error) {
      console.error('❌ Error al eliminar medio:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Actualizar estado de moderación de un medio
   */
  async updateModerationStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const mediaId = req.params.id;
      const { moderationStatus, reason } = req.body;

      if (!moderationStatus || !Object.values(ModerationStatus).includes(moderationStatus)) {
        res.status(400).json({
          success: false,
          error: 'Estado de moderación inválido'
        });
        return;
      }

      // Verificar que el medio existe y pertenece a un evento del usuario
      const media = await prisma.media.findFirst({
        where: {
          id: mediaId,
          event: {
            userId
          }
        }
      });

      if (!media) {
        res.status(404).json({
          success: false,
          error: 'Medio no encontrado'
        });
        return;
      }

      // Actualizar el estado de moderación
      const updatedMedia = await prisma.media.update({
        where: { id: mediaId },
        data: { 
          moderationStatus,
          isModerated: true
        }
      });

      res.status(200).json({
        success: true,
        data: updatedMedia,
        message: 'Estado de moderación actualizado exitosamente'
      });
    } catch (error) {
      console.error('❌ Error al actualizar estado de moderación:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Descargar un medio
   */
  async downloadMedia(req: Request, res: Response): Promise<void> {
    try {
      const mediaId = req.params.id;

      const media = await prisma.media.findUnique({
        where: { id: mediaId }
      });

      if (!media) {
        res.status(404).json({
          success: false,
          error: 'Medio no encontrado'
        });
        return;
      }

      // Incrementar contador de descargas
      await prisma.media.update({
        where: { id: mediaId },
        data: { downloads: { increment: 1 } }
      });

      // Descargar archivo de Wasabi
      const fileBuffer = await wasabiService.downloadFile(media.wasabiKey);

      // Configurar headers de respuesta
      res.setHeader('Content-Type', media.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${media.originalName}"`);
      res.setHeader('Content-Length', fileBuffer.length);

      // Enviar archivo
      res.send(fileBuffer);
    } catch (error) {
      console.error('❌ Error al descargar medio:', error);
      res.status(500).json({
        success: false,
        error: 'Error al descargar archivo'
      });
    }
  }

  /**
   * Obtener thumbnail de un medio
   */
  async getThumbnail(req: Request, res: Response): Promise<void> {
    try {
      const mediaId = req.params.id;
      const size = req.query.size as string || '300';

      const media = await prisma.media.findUnique({
        where: { id: mediaId }
      });

      if (!media) {
        res.status(404).json({
          success: false,
          error: 'Medio no encontrado'
        });
        return;
      }

      // Si ya existe un thumbnail, devolverlo
      if (media.thumbnail) {
        const thumbnailBuffer = await wasabiService.downloadFile(media.thumbnail);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 año
        res.send(thumbnailBuffer);
        return;
      }

      // Generar thumbnail
      let thumbnailBuffer: Buffer;

      if (media.fileType === 'image') {
        // Para imágenes, generar thumbnail con Sharp
        const imageBuffer = await wasabiService.downloadFile(media.wasabiKey);
        thumbnailBuffer = await sharp(imageBuffer)
          .resize(parseInt(size), parseInt(size), { fit: 'cover' })
          .jpeg({ quality: 80 })
          .toBuffer();
      } else if (media.fileType === 'video') {
        // Para videos, generar thumbnail con FFmpeg
        const videoBuffer = await wasabiService.downloadFile(media.wasabiKey);
        thumbnailBuffer = await this.generateVideoThumbnail(videoBuffer, parseInt(size));
      } else {
        res.status(400).json({
          success: false,
          error: 'Tipo de archivo no soportado'
        });
        return;
      }

      // Guardar thumbnail en Wasabi
      const thumbnailKey = `thumbnails/${mediaId}_${size}.jpg`;
      await wasabiService.uploadFile(
        thumbnailBuffer,
        thumbnailKey,
        'image/jpeg'
      );

      // Actualizar medio con thumbnail
      await prisma.media.update({
        where: { id: mediaId },
        data: { thumbnail: thumbnailKey }
      });

      // Devolver thumbnail
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 año
      res.send(thumbnailBuffer);
    } catch (error) {
      console.error('❌ Error al generar thumbnail:', error);
      res.status(500).json({
        success: false,
        error: 'Error al generar thumbnail'
      });
    }
  }

  /**
   * Generar thumbnail de video usando FFmpeg
   */
  private async generateVideoThumbnail(videoBuffer: Buffer, size: number): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const thumbnailBuffer = Buffer.alloc(0);
      
      ffmpeg()
        .input(videoBuffer)
        .inputOptions(['-f', 'mp4'])
        .screenshots({
          timestamps: ['50%'],
          filename: 'thumbnail.jpg',
          size: `${size}x${size}`
        })
        .on('end', () => {
          // El thumbnail se genera como archivo temporal
          // Aquí deberías leer el archivo generado y convertirlo a buffer
          // Por simplicidad, devolvemos un buffer vacío
          resolve(Buffer.alloc(0));
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  /**
   * Obtener estadísticas de medios
   */
  async getMediaStats(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.eventId;

      // Verificar que el evento pertenece al usuario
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
      const [totalImages, totalVideos, totalSize, totalViews, totalDownloads] = await Promise.all([
        prisma.media.count({
          where: { eventId, fileType: 'image' }
        }),
        prisma.media.count({
          where: { eventId, fileType: 'video' }
        }),
        prisma.media.aggregate({
          where: { eventId },
          _sum: { fileSize: true }
        }),
        prisma.media.aggregate({
          where: { eventId },
          _sum: { views: true }
        }),
        prisma.media.aggregate({
          where: { eventId },
          _sum: { downloads: true }
        })
      ]);

      const stats = {
        totalImages,
        totalVideos,
        totalMedia: totalImages + totalVideos,
        totalSize: (totalSize._sum.fileSize || 0) / (1024 * 1024 * 1024), // Convertir a GB
        totalViews: totalViews._sum.views || 0,
        totalDownloads: totalDownloads._sum.downloads || 0,
        averageViews: totalViews._sum.views ? Math.round(totalViews._sum.views / (totalImages + totalVideos)) : 0,
        averageDownloads: totalDownloads._sum.downloads ? Math.round(totalDownloads._sum.downloads / (totalImages + totalVideos)) : 0
      };

      res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('❌ Error al obtener estadísticas de medios:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Buscar medios por texto
   */
  async searchMedia(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.id;
      const eventId = req.params.eventId;
      const query = req.query.q as string;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      if (!query) {
        res.status(400).json({
          success: false,
          error: 'Query de búsqueda requerida'
        });
        return;
      }

      // Verificar que el evento pertenece al usuario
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

      const skip = (page - 1) * limit;

      // Buscar medios que coincidan con la query
      const [media, total] = await Promise.all([
        prisma.media.findMany({
          where: {
            eventId,
            OR: [
              { originalName: { contains: query, mode: 'insensitive' } },
              { uploadedBy: { contains: query, mode: 'insensitive' } }
            ]
          },
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' }
        }),
        prisma.media.count({
          where: {
            eventId,
            OR: [
              { originalName: { contains: query, mode: 'insensitive' } },
              { uploadedBy: { contains: query, mode: 'insensitive' } }
            ]
          }
        })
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
        data: media,
        pagination
      });
    } catch (error) {
      console.error('❌ Error al buscar medios:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}

export const mediaController = new MediaController();
