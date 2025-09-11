import { Router } from 'express';
import { userController } from '../controllers/userController';

const router = Router();

/**
 * @route   GET /api/users/profile
 * @desc    Obtener perfil del usuario
 * @access  Private
 */
router.get('/profile', userController.getProfile);

/**
 * @route   PUT /api/users/profile
 * @desc    Actualizar perfil del usuario
 * @access  Private
 */
router.put('/profile', userController.updateProfile);

/**
 * @route   GET /api/users/dashboard
 * @desc    Obtener datos del dashboard del usuario
 * @access  Private
 */
router.get('/dashboard', userController.getDashboardData);

/**
 * @route   GET /api/users/events
 * @desc    Obtener eventos del usuario
 * @access  Private
 */
router.get('/events', userController.getUserEvents);

/**
 * @route   GET /api/users/media
 * @desc    Obtener medios del usuario
 * @access  Private
 */
router.get('/media', userController.getUserMedia);

/**
 * @route   GET /api/users/stats
 * @desc    Obtener estadísticas del usuario
 * @access  Private
 */
router.get('/stats', userController.getUserStats);

/**
 * @route   DELETE /api/users/account
 * @desc    Eliminar cuenta del usuario
 * @access  Private
 */
router.delete('/account', userController.deleteAccount);

export default router;
