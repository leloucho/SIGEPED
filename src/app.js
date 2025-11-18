require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { initDatabase } = require('./database/database');
const chatbotController = require('./controllers/chatbotController');

const app = express();
const PORT = process.env.PORT || 3000;

// Configurar multer para upload de archivos
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Generar nombre único con timestamp
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const fileFilter = (req, file, cb) => {
    // Permitir archivos para corte láser y ploteo
    const allowedTypes = ['.dwg', '.dxf', '.pdf', '.jpg', '.jpeg', '.png', '.ai', '.eps'];
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(fileExtension)) {
        cb(null, true);
    } else {
        cb(new Error('Tipo de archivo no soportado. Formatos permitidos: DWG, DXF, PDF, JPG, PNG, AI, EPS.'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB máximo
    }
});

// Middleware
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

// Servir archivos estáticos
app.use(express.static('public'));

// Servir archivos de templates para WhatsApp
app.use('/files', express.static('templates'));

// Servir archivos subidos desde la carpeta uploads
app.use('/uploads', express.static(uploadDir));

// Middleware para logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// Rutas
// Webhook para mensajes entrantes de WhatsApp
app.post('/webhook/whatsapp', (req, res) => {
    chatbotController.handleIncomingMessage(req, res);
});

// Webhook para estado de mensajes
app.post('/webhook/status', (req, res) => {
    chatbotController.handleMessageStatus(req, res);
});

// Ruta para formulario de corte láser
app.get('/pedido/corte-laser', (req, res) => {
    const token = req.query.token;
    if (!token) {
        return res.status(400).send('Token requerido');
    }
    res.sendFile(path.join(__dirname, '../public/pedido-corte-laser.html'));
});

// Ruta para formulario de ploteo
app.get('/pedido/ploteo', (req, res) => {
    const token = req.query.token;
    if (!token) {
        return res.status(400).send('Token requerido');
    }
    res.sendFile(path.join(__dirname, '../public/pedido-ploteo.html'));
});

// Endpoint para upload de archivos desde el formulario web
app.post('/api/upload-files', upload.array('files', 10), async (req, res) => {
    try {
        console.log('--- DEBUG UPLOAD ENDPOINT ---');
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

        const ConversationService = require('./services/conversationService');
        const OrderService = require('./services/orderService');

        console.log('Buscando conversación con token:', token);
        
        // Buscar conversación por token
        const conversation = await ConversationService.getConversationByToken(token);
        
        console.log('Conversación encontrada:', conversation);
        
        if (!conversation) {
            console.log('ERROR: Token inválido o expirado');
            return res.status(404).json({ error: 'Token inválido o expirado' });
        }

        // Preparar información de archivos
        const fileNames = req.files.map(file => file.filename);
        const specsObj = JSON.parse(specifications);
        
        // Extraer comentarios (pueden estar vacíos)
        const comentarios = specsObj.comentarios || '';

        // Crear pedido con archivos
        const order = await OrderService.createOrderWithFiles({
            phoneNumber: conversation.phone_number,
            serviceType: 'corte_laser',
            serviceName: 'Corte Láser',
            files: fileNames,
            specifications: specsObj,
            status: 'Solicitado'
        });

        // Actualizar estado de conversación
        await ConversationService.updateConversationState(
            conversation.phone_number, 
            'awaiting_review_response'
        );

        // Enviar notificación por WhatsApp
        await chatbotController.sendFileReceivedNotification(
            conversation.phone_number,
            {
                files: fileNames,
                comentarios: comentarios
            }
        );

        res.json({ 
            success: true, 
            orderId: order.id,
            message: 'Archivos subidos exitosamente' 
        });

    } catch (error) {
        console.error('--- ERROR EN UPLOAD ENDPOINT ---');
        console.error('Error completo:', error);
        console.error('Stack:', error.stack);
        res.status(500).json({ error: 'Error interno del servidor: ' + error.message });
    }
});

// Endpoint para upload de archivos desde el formulario de ploteo
app.post('/api/upload-ploteo', upload.array('files', 10), async (req, res) => {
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

        const ConversationService = require('./services/conversationService');
        const OrderService = require('./services/orderService');

        console.log('Buscando conversación con token:', token);
        
        // Buscar conversación por token
        const conversation = await ConversationService.getConversationByToken(token);
        
        console.log('Conversación encontrada:', conversation);
        
        if (!conversation) {
            console.log('ERROR: Token inválido o expirado');
            return res.status(404).json({ error: 'Token inválido o expirado' });
        }

        // Preparar información de archivos
        const fileNames = req.files.map(file => file.filename);
        const specsObj = JSON.parse(specifications);
        
        // Crear descripción legible de las especificaciones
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

        // Crear pedido con archivos
        const order = await OrderService.createOrderWithFiles({
            phoneNumber: conversation.phone_number,
            serviceType: 'ploteo',
            serviceName: 'Ploteo',
            files: fileNames,
            specifications: { comentarios: specsDescription },
            status: 'Solicitado'
        });

        // Actualizar estado de conversación
        await ConversationService.updateConversationState(
            conversation.phone_number, 
            'awaiting_review_response'
        );

        // Enviar notificación por WhatsApp
        console.log(`📱 Preparando notificación para ${conversation.phone_number}`);
        console.log(`📁 Archivos: ${fileNames.length} archivo(s)`);
        console.log(`📝 Especificaciones: ${specsDescription}`);
        
        try {
            await chatbotController.sendFileReceivedNotification(
                conversation.phone_number,
                {
                    files: fileNames,
                    comentarios: specsDescription
                }
            );
            console.log(`✅ Notificación enviada exitosamente a ${conversation.phone_number}`);
        } catch (notificationError) {
            console.error(`❌ Error enviando notificación WhatsApp:`, notificationError);
        }

        console.log(`✅ Pedido de ploteo #${order.id} creado exitosamente`);
        
        res.json({ 
            success: true, 
            orderId: order.id,
            message: 'Pedido de ploteo enviado exitosamente' 
        });

    } catch (error) {
        console.error('--- ERROR EN PLOTEO UPLOAD ENDPOINT ---');
        console.error('Error completo:', error);
        console.error('Stack:', error.stack);
        res.status(500).json({ error: 'Error interno del servidor: ' + error.message });
    }
});

// Endpoint para que el trabajador apruebe/rechace pedidos
app.post('/api/orders/:id/review', async (req, res) => {
    try {
        const { reviewStatus, cost, comment, rejectReason } = req.body;
        const orderId = req.params.id;
        
        console.log(`--- REVISIÓN DE PEDIDO #${orderId} ---`);
        console.log('Review Status:', reviewStatus);
        console.log('Cost:', cost);
        console.log('Comment:', comment);
        console.log('Reject Reason:', rejectReason);
        
        const OrderService = require('./services/orderService');
        
        // Obtener datos del pedido actual
        const order = await OrderService.getOrderById(orderId);
        
        if (!order) {
            return res.status(404).json({ error: 'Pedido no encontrado' });
        }

        if (reviewStatus === 'aceptado') {
            // ACEPTAR: Actualizar con costo y cambiar estado
            await OrderService.updateOrderReview(orderId, 'aceptado', cost, comment);
            
            // Enviar mensaje de aceptación con cotización al cliente
            await chatbotController.sendAcceptanceMessage(
                order.phone_number,
                {
                    orderId: orderId,
                    cost: cost,
                    comment: comment,
                    serviceType: order.service_type,
                    files: order.uploaded_files ? JSON.parse(order.uploaded_files) : [],
                    specifications: order.specifications
                }
            );
            
        } else if (reviewStatus === 'rechazado') {
            // RECHAZAR: Actualizar estado y permitir resubida
            await OrderService.updateOrderReview(orderId, 'rechazado', null, rejectReason);
            
            // Enviar mensaje de rechazo con opción de resubir
            await chatbotController.sendRejectionMessage(
                order.phone_number,
                {
                    orderId: orderId,
                    rejectReason: rejectReason
                }
            );
        }
        
        res.json({ success: true });
        
    } catch (error) {
        console.error('Error en revisión de pedido:', error);
        res.status(500).json({ error: error.message });
    }
});

// Ruta para iniciar elaboración de un pedido confirmado
app.post('/api/orders/:id/start-elaboration', async (req, res) => {
    try {
        const { status } = req.body;
        const orderId = req.params.id;
        
        console.log(`--- INICIANDO ELABORACIÓN PEDIDO #${orderId} ---`);
        
        const OrderService = require('./services/orderService');
        
        // Actualizar estado a iniciado
        await OrderService.updateOrderStatus(orderId, status);
        
        // Obtener datos del pedido para enviar notificación
        const order = await OrderService.getOrderById(orderId);
        
        if (order) {
            // Enviar mensaje de inicio de elaboración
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
});

// API para que el trabajador actualice pedidos
app.get('/api/orders/pending', async (req, res) => {
    try {
        const OrderService = require('./services/orderService');
        const orders = await OrderService.getPendingOrders();
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/orders/:id/update', async (req, res) => {
    try {
        const { status, comment, estimatedTime, workerAction } = req.body;
        const orderId = req.params.id;
        
        console.log(`--- ACTUALIZACIÓN DE PEDIDO #${orderId} ---`);
        console.log('Status:', status);
        console.log('Comment:', comment);
        console.log('Worker Action:', workerAction);
        
        const OrderService = require('./services/orderService');
        
        // Actualizar pedido
        await OrderService.updateOrderWithComment(orderId, status, comment, estimatedTime);
        
        // Obtener datos del pedido para enviar notificación
        const order = await OrderService.getOrderById(orderId);
        
        if (order) {
            if (status === 'terminado' && workerAction === 'complete') {
                // Caso específico: pedido terminado -> enviar mensaje de pago
                await chatbotController.sendOrderCompletedMessage(
                    order.phone_number,
                    { comment: comment }
                );
            } else {
                // Otros casos: usar el mensaje genérico
                const message = await chatbotController.generateStatusUpdateMessage(order, status, comment, estimatedTime);
                await chatbotController.sendWhatsAppMessage(order.phone_number, message);
            }
        }
        
        res.json({ success: true });
    } catch (error) {
        console.error('Error actualizando pedido:', error);
        res.status(500).json({ error: error.message });
    }
});

// Ruta de verificación para Twilio
app.get('/webhook/whatsapp', (req, res) => {
    const verifyToken = process.env.WEBHOOK_VERIFY_TOKEN;
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode && token) {
        if (mode === 'subscribe' && token === verifyToken) {
            console.log('Webhook verificado exitosamente');
            res.status(200).send(challenge);
        } else {
            res.status(403).send('Token de verificación incorrecto');
        }
    } else {
        res.status(400).send('Parámetros de verificación faltantes');
    }
});

// Ruta de salud del servidor
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        service: 'ESIAD WhatsApp Chatbot'
    });
});

// Ruta raíz
app.get('/', (req, res) => {
    res.json({
        message: 'ESIAD Proyectos SAC - WhatsApp Chatbot',
        version: '1.0.0',
        endpoints: {
            webhook: '/webhook/whatsapp',
            status: '/webhook/status',
            health: '/health',
            admin: '/admin.html'
        }
    });
});

// Ruta para el panel de administración
app.get('/admin', (req, res) => {
    res.redirect('/admin.html');
});

// Manejo de errores
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        error: 'Error interno del servidor',
        timestamp: new Date().toISOString()
    });
});

// ======================================
// ENDPOINTS PARA PANEL DE ADMINISTRACIÓN
// ======================================

// Obtener todos los pedidos para el panel de admin
app.get('/api/admin/orders', async (req, res) => {
    try {
        console.log('--- API ADMIN ORDERS CALLED ---');
        
        const { Pool } = require('pg');
        const pool = new Pool({
            user: process.env.DB_USER || 'postgres',
            host: process.env.DB_HOST || 'localhost',
            database: process.env.DB_NAME || 'pedidos',
            password: process.env.DB_PASSWORD || '12345',
            port: process.env.DB_PORT || 5432,
        });

        console.log('Ejecutando consulta a la base de datos...');

        const result = await pool.query(`
            SELECT 
                id,
                phone_number,
                service_type,
                specifications,
                status,
                file_paths,
                customer_name,
                uploaded_files,
                worker_review_status,
                created_at,
                updated_at
            FROM orders 
            ORDER BY created_at DESC
        `);

        console.log('Resultados obtenidos:', result.rows.length, 'pedidos');

        await pool.end();

        const response = {
            success: true,
            orders: result.rows
        };

        console.log('Enviando respuesta:', JSON.stringify(response, null, 2));

        res.json(response);

    } catch (error) {
        console.error('--- ERROR EN API ADMIN ORDERS ---');
        console.error('Error obteniendo pedidos:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Descargar archivos de un pedido
app.get('/api/orders/:id/download', async (req, res) => {
    try {
        const orderId = req.params.id;
        const { Pool } = require('pg');
        const pool = new Pool({
            user: process.env.DB_USER || 'postgres',
            host: process.env.DB_HOST || 'localhost',
            database: process.env.DB_NAME || 'pedidos',
            password: process.env.DB_PASSWORD || '12345',
            port: process.env.DB_PORT || 5432,
        });

        const result = await pool.query('SELECT uploaded_files, file_paths FROM orders WHERE id = $1', [orderId]);
        await pool.end();

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Pedido no encontrado' });
        }

        const files = result.rows[0].uploaded_files || result.rows[0].file_paths || '';
        
        if (!files) {
            return res.status(404).json({ error: 'No hay archivos para descargar' });
        }

        // Por ahora, simplemente mostrar información de archivos
        // En un sistema real, aquí crearías un ZIP con los archivos
        res.json({
            success: true,
            message: 'Funcionalidad de descarga en desarrollo',
            files: files.split(',').map(f => f.trim()).filter(f => f)
        });

    } catch (error) {
        console.error('Error descargando archivos:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Inicializar servidor
async function startServer() {
    try {
        // Inicializar base de datos
        await initDatabase();
        console.log('✅ Base de datos inicializada');

        // Verificar variables de entorno críticas
        if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
            console.warn('⚠️  Variables de Twilio no configuradas. El envío de mensajes no funcionará.');
        }

        // Iniciar servidor
        app.listen(PORT, () => {
            console.log(`🚀 Servidor iniciado en puerto ${PORT}`);
            console.log(`📱 Webhook URL: http://localhost:${PORT}/webhook/whatsapp`);
            console.log(`🔍 Health check: http://localhost:${PORT}/health`);
            console.log(`📋 Estado: http://localhost:${PORT}/webhook/status`);
        });

    } catch (error) {
        console.error('❌ Error iniciando servidor:', error);
        process.exit(1);
    }
}

// Manejo de cierre graceful
process.on('SIGINT', () => {
    console.log('\n🛑 Cerrando servidor...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Cerrando servidor...');
    process.exit(0);
});

// Iniciar aplicación
startServer();

module.exports = app;