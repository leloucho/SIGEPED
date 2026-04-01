const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');

router.get('/api/admin/orders', (req, res) => orderController.getAdminOrders(req, res));

module.exports = router;
