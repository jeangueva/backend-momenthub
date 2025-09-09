import { Router } from 'express';
import { publicController } from '../controllers/publicController';
import { uploadMiddleware } from '../middleware/upload';

const router = Router();

/**
 * @route   GET /api/public/event/:eventId
 * @desc    Obtener información pública de un evento
 * @access  Public
 */
router.get('/event/:eventId', publicController.getEventInfo);

/**
 * @route   GET /api/public/gallery/:eventId
 * @desc    Obtener galería pública de un evento
 * @access  Public
 */
router.get('/gallery/:eventId', publicController.getEventGallery);

/**
 * @route   GET /api/public/upload/:eventId
 * @desc    Obtener página de subida para un evento
 * @access  Public
 */
router.get('/upload/:eventId', publicController.getUploadPage);

/**
 * @route   POST /api/public/upload/:eventId
 * @desc    Subir archivos a un evento
 * @access  Public
 */
router.post('/upload/:eventId', uploadMiddleware, publicController.uploadFiles);

/**
 * @route   POST /api/public/comment/:eventId
 * @desc    Agregar comentario a un medio
 * @access  Public
 */
router.post('/comment/:eventId', publicController.addComment);

/**
 * @route   GET /api/public/qr/:eventId
 * @desc    Obtener código QR de un evento
 * @access  Public
 */
router.get('/qr/:eventId', publicController.getEventQR);

/**
 * @route   GET /api/public/stats/:eventId
 * @desc    Obtener estadísticas públicas de un evento
 * @access  Public
 */
router.get('/stats/:eventId', publicController.getEventStats);

export default router;
