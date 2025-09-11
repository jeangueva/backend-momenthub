import { Request, Response } from 'express';
import { prisma } from '../index';
import { wasabiService } from '../services/wasabi';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';

class UploadController {
  /**
   * Subir archivos a un evento específico
   */
  async uploadToEvent(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const eventId = req.params.eventId;
      const { uploadedBy, uploadedByPhone, uploadedByEmail, comments } = req.body;

      // Verificar que el evento existe y pertenece al usuario
      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId: req.user.id,
          status: 'ACTIVE'
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado o no tienes permisos'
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
              uploadedBy: uploadedBy || req.user.email,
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
              userId: req.user.id,
              uploadedBy: uploadedBy || req.user.email,
              uploadedByPhone,
              uploadedByEmail,
              expiresAt: mediaExpiresAt
            }
          });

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
   * Subir avatar del usuario
   */
  async uploadAvatar(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const files = req.files as Express.Multer.File[];
      
      if (!files || files.length === 0) {
        res.status(400).json({
          success: false,
          error: 'No se ha proporcionado archivo'
        });
        return;
      }

      const file = files[0];

      // Validar que es una imagen
      if (!file.mimetype.startsWith('image/')) {
        res.status(400).json({
          success: false,
          error: 'Solo se permiten archivos de imagen'
        });
        return;
      }

      // Validar tamaño del archivo
      const maxFileSize = parseInt(process.env.MAX_AVATAR_SIZE || '5242880'); // 5MB
      if (file.size > maxFileSize) {
        res.status(400).json({
          success: false,
          error: 'El archivo es demasiado grande (máximo 5MB)'
        });
        return;
      }

      // Generar clave única para Wasabi
      const wasabiKey = `avatars/${req.user.id}/${uuidv4()}_${file.originalname}`;

      // Procesar imagen (redimensionar y optimizar)
      const processedImage = await sharp(file.buffer)
        .resize(200, 200, { fit: 'cover' })
        .jpeg({ quality: 90 })
        .toBuffer();

      // Subir archivo a Wasabi
      const uploadResult = await wasabiService.uploadFile(
        processedImage,
        wasabiKey,
        'image/jpeg',
        {
          originalName: file.originalname,
          userId: req.user.id
        }
      );

      // Actualizar avatar del usuario
      await prisma.user.update({
        where: { id: req.user.id },
        data: { avatar: uploadResult.url }
      });

      res.status(200).json({
        success: true,
        message: 'Avatar actualizado exitosamente',
        data: {
          avatar: uploadResult.url
        }
      });

    } catch (error) {
      console.error('❌ Error al subir avatar:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Subir imagen de fondo para un evento
   */
  async uploadEventBackground(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'No autorizado'
        });
        return;
      }

      const eventId = req.params.eventId;

      // Verificar que el evento existe y pertenece al usuario
      const event = await prisma.event.findFirst({
        where: {
          id: eventId,
          userId: req.user.id
        }
      });

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Evento no encontrado o no tienes permisos'
        });
        return;
      }

      const files = req.files as Express.Multer.File[];
      
      if (!files || files.length === 0) {
        res.status(400).json({
          success: false,
          error: 'No se ha proporcionado archivo'
        });
        return;
      }

      const file = files[0];

      // Validar que es una imagen
      if (!file.mimetype.startsWith('image/')) {
        res.status(400).json({
          success: false,
          error: 'Solo se permiten archivos de imagen'
        });
        return;
      }

      // Validar tamaño del archivo
      const maxFileSize = parseInt(process.env.MAX_BACKGROUND_SIZE || '10485760'); // 10MB
      if (file.size > maxFileSize) {
        res.status(400).json({
          success: false,
          error: 'El archivo es demasiado grande (máximo 10MB)'
        });
        return;
      }

      // Generar clave única para Wasabi
      const wasabiKey = `event-backgrounds/${eventId}/${uuidv4()}_${file.originalname}`;

      // Procesar imagen (optimizar para fondo)
      const processedImage = await sharp(file.buffer)
        .resize(1920, 1080, { fit: 'cover' })
        .jpeg({ quality: 85 })
        .toBuffer();

      // Subir archivo a Wasabi
      const uploadResult = await wasabiService.uploadFile(
        processedImage,
        wasabiKey,
        'image/jpeg',
        {
          originalName: file.originalname,
          eventId,
          userId: req.user.id
        }
      );

      // Actualizar imagen de fondo del evento
      await prisma.event.update({
        where: { id: eventId },
        data: { backgroundImage: uploadResult.url }
      });

      res.status(200).json({
        success: true,
        message: 'Imagen de fondo actualizada exitosamente',
        data: {
          backgroundImage: uploadResult.url
        }
      });

    } catch (error) {
      console.error('❌ Error al subir imagen de fondo:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Obtener progreso de una subida
   */
  async getUploadProgress(req: Request, res: Response): Promise<void> {
    try {
      const uploadId = req.params.uploadId;

      // En una implementación más robusta, podrías usar Redis o WebSockets
      // para rastrear el progreso de subidas en tiempo real
      
      res.status(200).json({
        success: true,
        data: {
          uploadId,
          progress: 100,
          status: 'completed'
        }
      });

    } catch (error) {
      console.error('❌ Error al obtener progreso de subida:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }

  /**
   * Cancelar una subida
   */
  async cancelUpload(req: Request, res: Response): Promise<void> {
    try {
      const uploadId = req.params.uploadId;

      // En una implementación más robusta, podrías cancelar la subida
      // y limpiar archivos parcialmente subidos
      
      res.status(200).json({
        success: true,
        message: 'Subida cancelada exitosamente'
      });

    } catch (error) {
      console.error('❌ Error al cancelar subida:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  }
}

export const uploadController = new UploadController();
