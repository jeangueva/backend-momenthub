import { Router } from 'express';
import { uploadController } from '../controllers/uploadController';
import { uploadMiddleware } from '../middleware/upload';

const router = Router();

/**
 * @route   POST /api/upload/event/:eventId
 * @desc    Subir archivos a un evento específico
 * @access  Private
 */
router.post('/event/:eventId', uploadMiddleware, uploadController.uploadToEvent);

/**
 * @route   POST /api/upload/avatar
 * @desc    Subir avatar del usuario
 * @access  Private
 */
router.post('/avatar', uploadMiddleware, uploadController.uploadAvatar);

/**
 * @route   POST /api/upload/event-background/:eventId
 * @desc    Subir imagen de fondo para un evento
 * @access  Private
 */
router.post('/event-background/:eventId', uploadMiddleware, uploadController.uploadEventBackground);

/**
 * @route   GET /api/upload/progress/:uploadId
 * @desc    Obtener progreso de una subida
 * @access  Private
 */
router.get('/progress/:uploadId', uploadController.getUploadProgress);

/**
 * @route   DELETE /api/upload/:uploadId
 * @desc    Cancelar una subida
 * @access  Private
 */
router.delete('/:uploadId', uploadController.cancelUpload);

export default router;
