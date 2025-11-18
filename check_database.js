const { Client } = require('pg');
require('dotenv').config();

async function checkDatabase() {
    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '12345',
        database: 'postgres' // Conectar a la DB por defecto
    });

    try {
        await client.connect();
        console.log('✅ Conectado a PostgreSQL');

        // Listar todas las bases de datos
        const result = await client.query(`
            SELECT datname FROM pg_database 
            WHERE datistemplate = false
            ORDER BY datname;
        `);

        console.log('\n📋 Bases de datos disponibles:');
        result.rows.forEach(row => {
            console.log(`  - ${row.datname}`);
        });

        // Verificar específicamente la base "pedidos"
        const pedidosCheck = await client.query(
            "SELECT 1 FROM pg_database WHERE datname = 'pedidos'"
        );

        if (pedidosCheck.rows.length > 0) {
            console.log('\n✅ La base de datos "pedidos" existe');
            
            // Conectar a la base pedidos para verificar las tablas
            await client.end();
            
            const pedidosClient = new Client({
                host: process.env.DB_HOST || 'localhost',
                port: process.env.DB_PORT || 5432,
                user: process.env.DB_USER || 'postgres',
                password: process.env.DB_PASSWORD || '12345',
                database: 'pedidos'
            });
            
            await pedidosClient.connect();
            console.log('✅ Conectado a la base de datos "pedidos"');
            
            // Verificar tablas
            const tablesResult = await pedidosClient.query(`
                SELECT tablename FROM pg_tables 
                WHERE schemaname = 'public'
                ORDER BY tablename;
            `);
            
            console.log('\n📊 Tablas en la base "pedidos":');
            if (tablesResult.rows.length > 0) {
                tablesResult.rows.forEach(row => {
                    console.log(`  - ${row.tablename}`);
                });
            } else {
                console.log('  No hay tablas creadas');
            }
            
            await pedidosClient.end();
            
        } else {
            console.log('\n❌ La base de datos "pedidos" NO existe');
            console.log('💡 Creando base de datos "pedidos"...');
            await client.query('CREATE DATABASE pedidos');
            console.log('✅ Base de datos "pedidos" creada exitosamente');
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        try {
            await client.end();
        } catch (e) {
            // Ignorar errores al cerrar
        }
    }
}

checkDatabase();