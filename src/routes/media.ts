import { Router } from 'express';
import { mediaController } from '../controllers/mediaController';

const router = Router();

/**
 * @route   GET /api/media/event/:eventId
 * @desc    Obtener todos los medios de un evento
 * @access  Private
 */
router.get('/event/:eventId', mediaController.getEventMedia);

/**
 * @route   GET /api/media/:id
 * @desc    Obtener un medio específico
 * @access  Private
 */
router.get('/:id', mediaController.getMedia);

/**
 * @route   DELETE /api/media/:id
 * @desc    Eliminar un medio
 * @access  Private
 */
router.delete('/:id', mediaController.deleteMedia);

/**
 * @route   PATCH /api/media/:id/moderation
 * @desc    Actualizar estado de moderación de un medio
 * @access  Private
 */
router.patch('/:id/moderation', mediaController.updateModerationStatus);

/**
 * @route   GET /api/media/:id/download
 * @desc    Descargar un medio
 * @access  Private
 */
router.get('/:id/download', mediaController.downloadMedia);

/**
 * @route   GET /api/media/:id/thumbnail
 * @desc    Obtener thumbnail de un medio
 * @access  Private
 */
router.get('/:id/thumbnail', mediaController.getThumbnail);

/**
 * @route   GET /api/media/event/:eventId/stats
 * @desc    Obtener estadísticas de medios de un evento
 * @access  Private
 */
router.get('/event/:eventId/stats', mediaController.getMediaStats);

/**
 * @route   GET /api/media/event/:eventId/search
 * @desc    Buscar medios por texto en un evento
 * @access  Private
 */
router.get('/event/:eventId/search', mediaController.searchMedia);

export default router;
