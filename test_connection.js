const { Client } = require('pg');

async function testConnection() {
    console.log('🔍 Probando conexión a PostgreSQL...');
    
    const client = new Client({
        host: 'localhost',
        port: 5432,
        user: 'postgres',
        password: '12345',
        database: 'postgres', // Base de datos por defecto
        connectionTimeoutMillis: 5000,
    });

    try {
        console.log('⏳ Intentando conectar...');
        await client.connect();
        console.log('✅ ¡Conexión exitosa!');
        
        // Probar una consulta simple
        const result = await client.query('SELECT version()');
        console.log('📋 Versión de PostgreSQL:', result.rows[0].version.substring(0, 50) + '...');
        
        // Verificar si existe la base de datos 'pedidos'
        const dbResult = await client.query(
            "SELECT 1 FROM pg_database WHERE datname = 'pedidos'"
        );
        
        if (dbResult.rows.length > 0) {
            console.log('✅ La base de datos "pedidos" existe');
        } else {
            console.log('⚠️  La base de datos "pedidos" NO existe');
            console.log('💡 Creando base de datos "pedidos"...');
            await client.query('CREATE DATABASE pedidos');
            console.log('✅ Base de datos "pedidos" creada exitosamente');
        }
        
    } catch (error) {
        console.log('❌ Error de conexión:', error.message);
        console.log('🔍 Código de error:', error.code);
        
        if (error.code === 'ECONNREFUSED') {
            console.log('\n💡 Posibles soluciones:');
            console.log('1. El servicio PostgreSQL no está ejecutándose');
            console.log('2. PostgreSQL está ejecutándose en un puerto diferente');
            console.log('3. PostgreSQL no acepta conexiones TCP/IP');
        } else if (error.code === '28P01') {
            console.log('\n💡 Error de autenticación:');
            console.log('1. Verifica el usuario y contraseña');
            console.log('2. Configura pg_hba.conf para permitir conexiones md5');
        } else if (error.code === 'ECONNRESET') {
            console.log('\n💡 Conexión reseteada:');
            console.log('1. PostgreSQL puede estar sobrecargado');
            console.log('2. Firewall bloqueando la conexión');
            console.log('3. Configuración de postgresql.conf incorrecta');
        }
    } finally {
        try {
            await client.end();
            console.log('🔌 Conexión cerrada');
        } catch (e) {
            // Ignorar errores al cerrar
        }
    }
}

testConnection();