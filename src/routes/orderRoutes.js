const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { upload } = require('../middleware/upload');

router.post('/api/upload-files', upload.array('files', 10), (req, res) => orderController.uploadFilesCorteLaser(req, res));
router.post('/api/upload-ploteo', upload.array('files', 10), (req, res) => orderController.uploadFilesPloteo(req, res));

router.post('/api/orders/:id/review', (req, res) => orderController.reviewOrder(req, res));
router.post('/api/orders/:id/start-elaboration', (req, res) => orderController.startElaboration(req, res));
router.get('/api/orders/pending', (req, res) => orderController.getPendingOrders(req, res));
router.post('/api/orders/:id/update', (req, res) => orderController.updateOrder(req, res));
router.get('/api/orders/:id/download', (req, res) => orderController.downloadOrderFiles(req, res));

module.exports = router;
