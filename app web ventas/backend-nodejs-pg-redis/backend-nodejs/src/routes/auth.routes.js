const express = require('express');
const router  = express.Router();
const authController = require('../controllers/auth.controller');
const authenticate   = require('../middleware/authenticate');
const { validateRegister, validateLogin } = require('../middleware/validators');

router.post('/register',    validateRegister, authController.register);
router.post('/login',       validateLogin,    authController.login);
router.post('/logout',      authenticate,     authController.logout);
router.post('/logout-all',  authenticate,     authController.logoutAll);
router.post('/refresh',                       authController.refreshToken);

module.exports = router;
