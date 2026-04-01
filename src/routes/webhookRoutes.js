const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbotController');
const webhookController = require('../controllers/webhookController');

router.post('/webhook/whatsapp', (req, res) => chatbotController.handleIncomingMessage(req, res));
router.post('/webhook/status', (req, res) => chatbotController.handleMessageStatus(req, res));
router.get('/webhook/whatsapp', (req, res) => webhookController.verifyWebhook(req, res));

module.exports = router;
