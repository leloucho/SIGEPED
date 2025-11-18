// EJEMPLO: Implementación simple de cola de mensajes con Redis + BullMQ
// NO es necesario implementar esto ahora, solo para entender el concepto

const Queue = require('bull');
const Redis = require('ioredis');

// 1. Configurar conexión a Redis
const redis = new Redis({
    host: 'localhost',
    port: 6379,
    db: 0
});

// 2. Crear cola de mensajes de WhatsApp
const whatsappQueue = new Queue('WhatsApp Messages', {
    redis: {
        port: 6379,
        host: 'localhost'
    }
});

// 3. Función para agregar mensaje a la cola
async function queueWhatsAppMessage(phoneNumber, message, priority = 'normal') {
    try {
        const job = await whatsappQueue.add('send-message', {
            phoneNumber,
            message,
            timestamp: new Date(),
            attempts: 0
        }, {
            // Opciones del trabajo
            attempts: 3,           // Reintentar hasta 3 veces
            backoff: 'exponential', // Espera creciente entre reintentos
            delay: priority === 'high' ? 0 : 5000, // Mensajes importantes sin delay
            removeOnComplete: 100,  // Mantener solo 100 trabajos completados
            removeOnFail: 50       // Mantener solo 50 trabajos fallidos
        });
        
        console.log(`📨 Mensaje encolado: ${job.id} para ${phoneNumber}`);
        return job.id;
    } catch (error) {
        console.error('❌ Error encolando mensaje:', error);
        throw error;
    }
}

// 4. Procesador de mensajes (worker)
whatsappQueue.process('send-message', 5, async (job) => {
    const { phoneNumber, message } = job.data;
    
    try {
        console.log(`📤 Enviando mensaje a ${phoneNumber}...`);
        
        // Aquí va tu lógica actual de envío
        const twilio = require('twilio');
        const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        
        const result = await client.messages.create({
            from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
            to: `whatsapp:${phoneNumber}`,
            body: message
        });
        
        console.log(`✅ Mensaje enviado exitosamente: ${result.sid}`);
        return { success: true, messageId: result.sid };
        
    } catch (error) {
        console.error(`❌ Error enviando mensaje a ${phoneNumber}:`, error);
        
        // El trabajo fallará y se reintentará automáticamente
        throw error;
    }
});

// 5. Eventos de la cola para monitoreo
whatsappQueue.on('completed', (job, result) => {
    console.log(`✅ Trabajo ${job.id} completado:`, result);
});

whatsappQueue.on('failed', (job, err) => {
    console.log(`❌ Trabajo ${job.id} falló:`, err.message);
});

whatsappQueue.on('stalled', (job) => {
    console.log(`⏸️ Trabajo ${job.id} se atoró`);
});

// 6. Cómo usarías esto en tu chatbotController.js
class ChatbotControllerWithQueue {
    async sendAcceptanceMessage(phoneNumber, orderData) {
        const message = `✅ Tu pedido ha sido aceptado.
📋 Pedido #${orderData.orderId}
💰 Precio: S/ ${orderData.cost}
¿Está de acuerdo?`;
        
        // En lugar de enviar directamente, encolar el mensaje
        await queueWhatsAppMessage(phoneNumber, message, 'high');
        
        // Respuesta inmediata (no espera a que se envíe)
        return { queued: true };
    }
    
    async sendRejectionMessage(phoneNumber, orderData) {
        const message = `❌ Tu pedido fue rechazado: ${orderData.rejectReason}`;
        
        await queueWhatsAppMessage(phoneNumber, message, 'high');
        return { queued: true };
    }
}

// 7. Estadísticas de la cola
async function getQueueStats() {
    const waiting = await whatsappQueue.getWaiting();
    const active = await whatsappQueue.getActive();
    const completed = await whatsappQueue.getCompleted();
    const failed = await whatsappQueue.getFailed();
    
    return {
        waiting: waiting.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length
    };
}

module.exports = {
    whatsappQueue,
    queueWhatsAppMessage,
    getQueueStats
};

/* 
INSTALACIÓN (si quisieras implementarlo):

npm install bull ioredis redis

Y necesitarías tener Redis instalado:
- Windows: https://redis.io/download
- O usar Redis en la nube: https://redis.com/

VENTAJAS de este approach:
✅ Mensajes no se pierden nunca
✅ Reintentos automáticos
✅ Respuesta inmediata al operario
✅ Escalabilidad (puede manejar miles de mensajes)
✅ Monitoreo y estadísticas
✅ Prioridades (mensajes urgentes primero)

DESVENTAJAS:
❌ Complejidad adicional
❌ Necesitas Redis (otro servicio)
❌ Más código para mantener
❌ Debugging más complejo
*/