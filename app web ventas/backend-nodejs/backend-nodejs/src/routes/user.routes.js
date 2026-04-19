const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const authenticate = require('../middleware/authenticate');
const authorize    = require('../middleware/authorize');

router.get('/',       authenticate, authorize('admin'), userController.getAll);
router.get('/:id',    authenticate,                     userController.getById);
router.put('/:id',    authenticate,                     userController.update);
router.delete('/:id', authenticate, authorize('admin'), userController.remove);

module.exports = router;
