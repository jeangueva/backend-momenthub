import { Router } from 'express';
import { eventController } from '../controllers/eventController';
import { validateEvent } from '../middleware/validation';

const router = Router();

/**
 * @route   POST /api/events
 * @desc    Crear un nuevo evento
 * @access  Private
 */
router.post('/', validateEvent, eventController.createEvent);

/**
 * @route   GET /api/events
 * @desc    Obtener todos los eventos del usuario
 * @access  Private
 */
router.get('/', eventController.getUserEvents);

/**
 * @route   GET /api/events/:id
 * @desc    Obtener un evento específico
 * @access  Private
 */
router.get('/:id', eventController.getEvent);

/**
 * @route   PUT /api/events/:id
 * @desc    Actualizar un evento
 * @access  Private
 */
router.put('/:id', validateEvent, eventController.updateEvent);

/**
 * @route   DELETE /api/events/:id
 * @desc    Eliminar un evento
 * @access  Private
 */
router.delete('/:id', eventController.deleteEvent);

/**
 * @route   GET /api/events/:id/stats
 * @desc    Obtener estadísticas del evento
 * @access  Private
 */
router.get('/:id/stats', eventController.getEventStats);

/**
 * @route   PATCH /api/events/:id/status
 * @desc    Cambiar estado del evento (pausar/activar)
 * @access  Private
 */
router.patch('/:id/status', eventController.toggleEventStatus);

/**
 * @route   POST /api/events/:id/qr-regenerate
 * @desc    Regenerar código QR del evento
 * @access  Private
 */
router.post('/:id/qr-regenerate', eventController.regenerateQRCode);

export default router;
