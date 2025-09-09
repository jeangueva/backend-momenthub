import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { ApiResponse } from '../types';

// Configuración de multer para memoria (sin guardar en disco)
const storage = multer.memoryStorage();

// Filtro de archivos
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedImageTypes = process.env.ALLOWED_IMAGE_TYPES?.split(',') || [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
  ];
  
  const allowedVideoTypes = process.env.ALLOWED_VIDEO_TYPES?.split(',') || [
    'video/mp4',
    'video/mov',
    'video/avi',
    'video/mkv'
  ];

  const allowedTypes = [...allowedImageTypes, ...allowedVideoTypes];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Tipo de archivo no permitido: ${file.mimetype}`));
  }
};

// Configuración de multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '104857600'), // 100MB por defecto
    files: parseInt(process.env.MAX_FILES_PER_UPLOAD || '10') // 10 archivos por defecto
  }
});

// Middleware de subida de archivos
export const uploadMiddleware = upload.array('files', parseInt(process.env.MAX_FILES_PER_UPLOAD || '10'));

// Middleware de manejo de errores de multer
export const handleUploadErrors = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (error instanceof multer.MulterError) {
    let message = 'Error en la subida de archivos';
    
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        message = 'Uno o más archivos exceden el tamaño máximo permitido';
        break;
      case 'LIMIT_FILE_COUNT':
        message = 'Demasiados archivos. Máximo permitido: ' + (process.env.MAX_FILES_PER_UPLOAD || '10');
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = 'Campo de archivo inesperado';
        break;
      default:
        message = error.message;
    }

    const response: ApiResponse = {
      success: false,
      error: message
    };

    res.status(400).json(response);
    return;
  }

  if (error.message && error.message.includes('Tipo de archivo no permitido')) {
    const response: ApiResponse = {
      success: false,
      error: error.message
    };

    res.status(400).json(response);
    return;
  }

  // Pasar otros errores al siguiente middleware
  next(error);
};

// Middleware para validar archivos antes de procesar
export const validateUploadedFiles = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    const files = req.files as Express.Multer.File[];
    
    if (!files || files.length === 0) {
      res.status(400).json({
        success: false,
        error: 'No se han proporcionado archivos'
      });
      return;
    }

    // Validar cada archivo
    const errors: string[] = [];
    let totalSize = 0;

    for (const file of files) {
      // Validar tamaño individual
      const maxFileSize = parseInt(process.env.MAX_FILE_SIZE || '104857600');
      if (file.size > maxFileSize) {
        errors.push(`Archivo ${file.originalname} excede el tamaño máximo de ${Math.round(maxFileSize / (1024 * 1024))}MB`);
      }

      // Validar nombre del archivo
      if (!file.originalname || file.originalname.trim().length === 0) {
        errors.push('Nombre de archivo inválido');
      }

      // Validar que el archivo no esté vacío
      if (file.size === 0) {
        errors.push(`Archivo ${file.originalname} está vacío`);
      }

      totalSize += file.size;
    }

    // Validar tamaño total
    const maxTotalSize = parseInt(process.env.MAX_TOTAL_UPLOAD_SIZE || '524288000'); // 500MB por defecto
    if (totalSize > maxTotalSize) {
      errors.push(`El tamaño total de los archivos excede el límite de ${Math.round(maxTotalSize / (1024 * 1024))}MB`);
    }

    if (errors.length > 0) {
      res.status(400).json({
        success: false,
        error: 'Errores de validación en los archivos',
        details: errors
      });
      return;
    }

    // Agregar información de validación a la request
    (req as any).uploadValidation = {
      totalFiles: files.length,
      totalSize,
      files: files.map(file => ({
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype
      }))
    };

    next();
  } catch (error) {
    console.error('❌ Error en validación de archivos:', error);
    res.status(500).json({
      success: false,
      error: 'Error interno del servidor'
    });
  }
};

// Middleware para comprimir imágenes antes de procesar
export const compressImages = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const files = req.files as Express.Multer.File[];
    
    if (!files) {
      next();
      return;
    }

    // Procesar solo imágenes
    for (const file of files) {
      if (file.mimetype.startsWith('image/')) {
        try {
          // Aquí podrías implementar compresión de imágenes si es necesario
          // Por ahora, solo validamos que sea una imagen válida
          if (file.size > 0 && file.buffer) {
            // El archivo ya está en memoria y es válido
            continue;
          }
        } catch (error) {
          console.error(`Error al procesar imagen ${file.originalname}:`, error);
        }
      }
    }

    next();
  } catch (error) {
    console.error('❌ Error en compresión de imágenes:', error);
    next(error);
  }
};

// Middleware para generar metadatos de archivos
export const generateFileMetadata = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    const files = req.files as Express.Multer.File[];
    
    if (!files) {
      next();
      return;
    }

    // Agregar metadatos básicos a cada archivo
    for (const file of files) {
      (file as any).metadata = {
        uploadedAt: new Date(),
        fileType: file.mimetype.startsWith('image/') ? 'image' : 'video',
        extension: file.originalname?.split('.').pop()?.toLowerCase(),
        isImage: file.mimetype.startsWith('image/'),
        isVideo: file.mimetype.startsWith('video/')
      };
    }

    next();
  } catch (error) {
    console.error('❌ Error al generar metadatos:', error);
    next(error);
  }
};

// Middleware para limpiar archivos temporales en caso de error
export const cleanupOnError = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Si hay archivos en memoria, limpiarlos
    if (req.files) {
      const files = req.files as Express.Multer.File[];
      for (const file of files) {
        if (file.buffer) {
          // Liberar memoria del buffer
          (file as any).buffer = null;
        }
      }
    }

    // Pasar el error al siguiente middleware
    next(error);
  } catch (cleanupError) {
    console.error('❌ Error en limpieza de archivos:', cleanupError);
    next(error);
  }
};
