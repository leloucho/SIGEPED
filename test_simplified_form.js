const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'pedidos',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

async function insertTestToken() {
    const client = await pool.connect();
    
    try {
        const testPhone = '+51987654321';
        const testToken = 'test_token_1762389310224';
        const webFormUrl = `https://amirah-undatable-shaniqua.ngrok-free.dev/pedido/corte-laser?token=${testToken}`;
        
        console.log('🔧 Insertando token de prueba para formulario simplificado...');
        
        // Primero eliminar si existe
        await client.query('DELETE FROM conversations WHERE phone_number = $1', [testPhone]);
        
        // Insertar nueva conversación
        await client.query(`
            INSERT INTO conversations (phone_number, current_state, selected_service, web_token, web_form_url, created_at, updated_at) 
            VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        `, [testPhone, 'awaiting_web_upload', 'corte_laser', testToken, webFormUrl]);
        
        console.log('✅ Token insertado exitosamente!');
        console.log(`📱 Teléfono: ${testPhone}`);
        console.log(`🔑 Token: ${testToken}`);
        console.log(`🌐 URL del formulario: ${webFormUrl}`);
        console.log('');
        console.log('🧪 INSTRUCCIONES DE PRUEBA:');
        console.log('1. Abre la URL en tu navegador');
        console.log('2. Sube un archivo DWG/PDF/DXF');
        console.log('3. Opcional: Agrega comentarios');
        console.log('4. Envía el formulario');
        console.log('5. Verifica que se registre en la base de datos');
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        client.release();
        await pool.end();
    }
}

insertTestToken();