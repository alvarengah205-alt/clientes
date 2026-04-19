const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { validateRegister, validateLogin } = require('../middleware/validators');

router.post('/register', validateRegister, authController.register);
router.post('/login',    validateLogin,    authController.login);
router.post('/logout',                     authController.logout);
router.post('/refresh',                    authController.refreshToken);

module.exports = router;
