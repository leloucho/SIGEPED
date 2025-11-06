const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'pedidos',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

async function createTestOrder() {
    const client = await pool.connect();
    
    try {
        console.log('🔧 Creando pedido de prueba completo...');
        
        const testPhone = '+51987654321';
        const testToken = 'test_token_flow_' + Date.now();
        
        // 1. Limpiar datos anteriores
        await client.query('DELETE FROM orders WHERE phone_number = $1', [testPhone]);
        await client.query('DELETE FROM conversations WHERE phone_number = $1', [testPhone]);
        
        // 2. Crear conversación
        await client.query(`
            INSERT INTO conversations (phone_number, current_state, selected_service, web_token, web_form_url, created_at, updated_at) 
            VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        `, [testPhone, 'awaiting_review_response', 'corte_laser', testToken, `https://amirah-undatable-shaniqua.ngrok-free.dev/pedido/corte-laser?token=${testToken}`]);
        
        // 3. Crear pedido con archivos simulados
        const orderResult = await client.query(`
            INSERT INTO orders (phone_number, service_type, specifications, status, uploaded_files, worker_review_status, created_at, updated_at) 
            VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW()) 
            RETURNING id
        `, [
            testPhone, 
            'corte_laser', 
            'Comentarios: Necesito corte de precisión para prototipo', 
            'Solicitado', 
            JSON.stringify([
                {originalname: 'diseño1.dwg', filename: 'upload_123_diseño1.dwg', size: 2048000},
                {originalname: 'plano2.dxf', filename: 'upload_124_plano2.dxf', size: 1536000}
            ]), 
            'pending'
        ]);
        
        const orderId = orderResult.rows[0].id;
        
        console.log('✅ Pedido de prueba creado exitosamente!');
        console.log('');
        console.log('📋 DATOS DE PRUEBA:');
        console.log(`📱 Teléfono: ${testPhone}`);
        console.log(`🆔 Pedido ID: ${orderId}`);
        console.log(`🔑 Token: ${testToken}`);
        console.log(`📁 Archivos simulados: 2 archivos DWG/DXF`);
        console.log(`📝 Estado: Solicitado (esperando revisión)`);
        console.log('');
        console.log('🧪 FLUJO COMPLETO DE PRUEBA:');
        console.log('1. Ve al panel admin: https://amirah-undatable-shaniqua.ngrok-free.dev/admin.html');
        console.log('2. Busca el pedido ID:', orderId);
        console.log('3. PRUEBA ACEPTAR: Ingresa costo (ej: 150.50) → Click "Aceptar"');
        console.log('4. PRUEBA RECHAZAR: Ingresa motivo → Click "Rechazar"');
        console.log('5. Observa los mensajes automáticos en WhatsApp');
        console.log('');
        console.log('📊 ESTADOS DEL FLUJO:');
        console.log('Solicitado → Aceptado → Iniciado → Terminado');
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        client.release();
        await pool.end();
    }
}

createTestOrder();