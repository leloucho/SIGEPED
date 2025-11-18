const { Client } = require('pg');

async function findPostgreSQLPort() {
    const commonPorts = [5432, 5433, 5434, 5435];
    
    for (const port of commonPorts) {
        console.log(`🔍 Probando puerto ${port}...`);
        
        const client = new Client({
            host: 'localhost',
            port: port,
            user: 'postgres',
            password: '12345',
            database: 'postgres',
            connectionTimeoutMillis: 3000,
        });

        try {
            await client.connect();
            console.log(`✅ ¡Conexión exitosa en puerto ${port}!`);
            
            const result = await client.query('SELECT version()');
            console.log('📋 PostgreSQL encontrado:', result.rows[0].version.substring(0, 60));
            
            await client.end();
            return port;
        } catch (error) {
            console.log(`❌ Puerto ${port}: ${error.message}`);
            try {
                await client.end();
            } catch (e) {
                // Ignorar
            }
        }
    }
    
    return null;
}

findPostgreSQLPort().then(port => {
    if (port) {
        console.log(`\n🎯 PostgreSQL está ejecutándose en puerto: ${port}`);
        console.log('💡 Actualiza tu archivo .env con este puerto:');
        console.log(`DB_PORT=${port}`);
    } else {
        console.log('\n❌ No se pudo encontrar PostgreSQL en ningún puerto común');
        console.log('💡 Posibles soluciones:');
        console.log('1. Reinicia tu computadora');
        console.log('2. Reinstala PostgreSQL');
        console.log('3. Verifica si hay múltiples instalaciones');
    }
});