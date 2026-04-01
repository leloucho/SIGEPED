const path = require('path');
const OrderService = require('../services/orderService');
const ConversationService = require('../services/conversationService');
const chatbotController = require('./chatbotController');
const { pool } = require('../database/database');

module.exports = {
  async uploadFilesCorteLaser(req, res) {
    try {
      console.log('--- DEBUG UPLOAD ENDPOINT (CORTE LÁSER) ---');
      console.log('Body:', req.body);
      console.log('Files:', req.files ? req.files.length : 0);
      const { token, specifications } = req.body;
      console.log('Token recibido:', token);
      if (!token) {
        console.log('ERROR: Token no proporcionado');
        return res.status(400).json({ error: 'Token requerido' });
      }
      if (!req.files || req.files.length === 0) {
        console.log('ERROR: No hay archivos');
        return res.status(400).json({ error: 'No se subieron archivos' });
      }
      const conversation = await ConversationService.getConversationByToken(token);
      console.log('Conversación encontrada:', conversation);
      if (!conversation) {
        console.log('ERROR: Token inválido o expirado');
        return res.status(404).json({ error: 'Token inválido o expirado' });
      }
      const fileNames = req.files.map(file => file.filename);
      const specsObj = JSON.parse(specifications);
      const comentarios = specsObj.comentarios || '';
      const order = await OrderService.createOrderWithFiles({
        phoneNumber: conversation.phone_number,
        serviceType: 'corte_laser',
        serviceName: 'Corte Láser',
        files: fileNames,
        specifications: specsObj,
        status: 'Solicitado'
      });
      await ConversationService.updateConversationState(
        conversation.phone_number,
        'awaiting_review_response'
      );
      await chatbotController.sendFileReceivedNotification(
        conversation.phone_number,
        { files: fileNames, comentarios }
      );
      res.json({ success: true, orderId: order.id, message: 'Archivos subidos exitosamente' });
    } catch (error) {
      console.error('--- ERROR EN UPLOAD ENDPOINT (CORTE LÁSER) ---');
      console.error('Error completo:', error);
      console.error('Stack:', error.stack);
      res.status(500).json({ error: 'Error interno del servidor: ' + error.message });
    }
  },

  async uploadFilesPloteo(req, res) {
    try {
      console.log('--- DEBUG PLOTEO UPLOAD ENDPOINT ---');
      console.log('Body:', req.body);
      console.log('Files:', req.files ? req.files.length : 0);
      const { token, specifications } = req.body;
      console.log('Token recibido:', token);
      if (!token) {
        console.log('ERROR: Token no proporcionado');
        return res.status(400).json({ error: 'Token requerido' });
      }
      if (!req.files || req.files.length === 0) {
        console.log('ERROR: No hay archivos');
        return res.status(400).json({ error: 'No se subieron archivos' });
      }
      const conversation = await ConversationService.getConversationByToken(token);
      console.log('Conversación encontrada:', conversation);
      if (!conversation) {
        console.log('ERROR: Token inválido o expirado');
        return res.status(404).json({ error: 'Token inválido o expirado' });
      }
      const fileNames = req.files.map(file => file.filename);
      const specsObj = JSON.parse(specifications);
      let specsDescription = '';
      if (specsObj.size) {
        if (specsObj.size === 'custom') {
          specsDescription += `Tamaño: ${specsObj.custom_width}x${specsObj.custom_height}mm (personalizado)`;
        } else {
          specsDescription += `Tamaño: ${specsObj.size}`;
        }
      }
      if (specsObj.material) specsDescription += ` | Material: ${specsObj.material}`;
      if (specsObj.colors) specsDescription += ` | Colores: ${specsObj.colors}`;
      if (specsObj.quantity) specsDescription += ` | Cantidad: ${specsObj.quantity}`;
      if (specsObj.finishing) specsDescription += ` | Acabado: ${specsObj.finishing}`;
      if (specsObj.comments) specsDescription += ` | Comentarios: ${specsObj.comments}`;
      const order = await OrderService.createOrderWithFiles({
        phoneNumber: conversation.phone_number,
        serviceType: 'ploteo',
        serviceName: 'Ploteo',
        files: fileNames,
        specifications: { comentarios: specsDescription },
        status: 'Solicitado'
      });
      await ConversationService.updateConversationState(
        conversation.phone_number,
        'awaiting_review_response'
      );
      console.log(`📱 Preparando notificación para ${conversation.phone_number}`);
      console.log(`📁 Archivos: ${fileNames.length} archivo(s)`);
      console.log(`📝 Especificaciones: ${specsDescription}`);
      try {
        await chatbotController.sendFileReceivedNotification(
          conversation.phone_number,
          { files: fileNames, comentarios: specsDescription }
        );
        console.log(`✅ Notificación enviada exitosamente a ${conversation.phone_number}`);
      } catch (notificationError) {
        console.error(`❌ Error enviando notificación WhatsApp:`, notificationError);
      }
      console.log(`✅ Pedido de ploteo #${order.id} creado exitosamente`);
      res.json({ success: true, orderId: order.id, message: 'Pedido de ploteo enviado exitosamente' });
    } catch (error) {
      console.error('--- ERROR EN PLOTEO UPLOAD ENDPOINT ---');
      console.error('Error completo:', error);
      console.error('Stack:', error.stack);
      res.status(500).json({ error: 'Error interno del servidor: ' + error.message });
    }
  },

  async reviewOrder(req, res) {
    try {
      const { reviewStatus, cost, comment, rejectReason } = req.body;
      const orderId = req.params.id;
      const order = await OrderService.getOrderById(orderId);
      if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
      if (reviewStatus === 'aceptado') {
        await OrderService.updateOrderReview(orderId, 'aceptado', cost, comment);
        await chatbotController.sendAcceptanceMessage(order.phone_number, {
          orderId,
          cost,
          comment,
          serviceType: order.service_type,
          files: order.uploaded_files ? JSON.parse(order.uploaded_files) : [],
          specifications: order.specifications
        });
      } else if (reviewStatus === 'rechazado') {
        await OrderService.updateOrderReview(orderId, 'rechazado', null, rejectReason);
        await chatbotController.sendRejectionMessage(order.phone_number, { orderId, rejectReason });
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error en revisión de pedido:', error);
      res.status(500).json({ error: error.message });
    }
  },

  async startElaboration(req, res) {
    try {
      const { status } = req.body;
      const orderId = req.params.id;
      await OrderService.updateOrderStatus(orderId, status);
      const order = await OrderService.getOrderById(orderId);
      if (order) {
        const message = `🛠️ *La elaboración de tu pedido ha comenzado.*

📋 *Pedido #${order.id}*

Se hará de la manera más rápida posible.

Te notificaremos cuando esté listo para recoger.`;
        await chatbotController.sendWhatsAppMessage(order.phone_number, message);
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error iniciando elaboración:', error);
      res.status(500).json({ error: error.message });
    }
  },

  async getPendingOrders(req, res) {
    try {
      const orders = await OrderService.getPendingOrders();
      res.json(orders);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },

  async updateOrder(req, res) {
    try {
      const { status, comment, estimatedTime, workerAction } = req.body;
      const orderId = req.params.id;
      await OrderService.updateOrderWithComment(orderId, status, comment, estimatedTime);
      const order = await OrderService.getOrderById(orderId);
      if (order) {
        if (status === 'terminado' && workerAction === 'complete') {
          await chatbotController.sendOrderCompletedMessage(order.phone_number, { comment });
        } else {
          const msg = await chatbotController.generateStatusUpdateMessage(order, status, comment, estimatedTime);
          await chatbotController.sendWhatsAppMessage(order.phone_number, msg);
        }
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error actualizando pedido:', error);
      res.status(500).json({ error: error.message });
    }
  },

  async getAdminOrders(req, res) {
    try {
      const result = await pool.query(`
        SELECT 
          id, phone_number, service_type, specifications, status, file_paths,
          customer_name, uploaded_files, worker_review_status, created_at, updated_at
        FROM orders 
        ORDER BY created_at DESC
      `);
      res.json({ success: true, orders: result.rows });
    } catch (error) {
      console.error('Error obteniendo pedidos:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  },

  async downloadOrderFiles(req, res) {
    try {
      const orderId = req.params.id;
      const result = await pool.query('SELECT uploaded_files, file_paths FROM orders WHERE id = $1', [orderId]);
      if (result.rows.length === 0) return res.status(404).json({ error: 'Pedido no encontrado' });
      const files = result.rows[0].uploaded_files || result.rows[0].file_paths || '';
      if (!files) return res.status(404).json({ error: 'No hay archivos para descargar' });
      res.json({
        success: true,
        message: 'Funcionalidad de descarga en desarrollo',
        files: files.split(',').map(f => f.trim()).filter(f => f)
      });
    } catch (error) {
      console.error('Error descargando archivos:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
};
