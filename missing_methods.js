    // Manejar confirmación del cliente (confirmar/rechazar cotización)
    async handleClientConfirmation(phoneNumber, messageBody) {
        if (messageBody === 'confirmar') {
            // Cliente acepta el pedido
            const orders = await OrderService.getOrdersByPhone(phoneNumber);
            const lastOrder = orders[0]; // El más reciente
            
            if (lastOrder) {
                // Cambiar estado a iniciado
                await OrderService.updateOrderToInitiated(lastOrder.id);
                
                await ConversationService.updateConversationState(phoneNumber, 'completed');
                
                return `✅ *Pedido aceptado.*

Gracias por tu decisión, confirmaste tu pedido.

🛠️ *En este momento iniciaremos con la elaboración.*

Te notificaremos cuando esté listo para recoger.`;
            }
            
        } else if (messageBody === 'rechazar') {
            // Cliente rechaza el pedido
            await ConversationService.updateConversationState(phoneNumber, 'completed');
            
            return `❌ *Pedido cancelado.*

Lamentamos tu decisión, no se pudo concretar el pedido.

Nos veremos en otra oportunidad.`;
            
        } else {
            // Respuesta no válida
            return `Por favor, responde solo:
✅ *"confirmar"* - Para aceptar el pedido
❌ *"rechazar"* - Para cancelar el pedido`;
        }
    }

    // Enviar mensaje cuando el pedido está terminado
    async sendOrderCompletedMessage(phoneNumber, data) {
        let message = `✅ *Tu pedido está listo para recoger.*`;
        
        if (data.comment && data.comment.trim()) {
            message += `\n\n📝 *Mensaje del equipo:* ${data.comment}`;
        }
        
        message += `\n\n💰 *Puede realizar el pago del pedido para su recojo respectivo.*

Aquí le dejamos los diversos métodos de pago:

📱 *Yape:* 999999999
🏦 *Cuenta BCP:* 19193200962025  
🏦 *Cuenta Interbank:* 19193200963024
💵 *Pago en efectivo* al momento de la entrega

*Gracias por su preferencia, ESIAD Proyectos le estará esperando juntamente con su pedido.*`;

        await this.sendWhatsAppMessage(phoneNumber, message);
    }
}

module.exports = new ChatbotController();