const { Client } = require('pg');
require('dotenv').config();

async function createDatabase() {
    // Conectar a PostgreSQL sin especificar base de datos
    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '12345',
        database: 'postgres' // Conectar a la DB por defecto
    });

    try {
        await client.connect();
        console.log('Conectado a PostgreSQL');

        // Verificar si la base de datos existe
        const result = await client.query(
            "SELECT 1 FROM pg_database WHERE datname = 'pedidos'"
        );

        if (result.rows.length === 0) {
            // Crear la base de datos
            await client.query('CREATE DATABASE pedidos');
            console.log('Base de datos "pedidos" creada exitosamente');
        } else {
            console.log('La base de datos "pedidos" ya existe');
        }

    } catch (error) {
        console.error('Error:', error.message);
        if (error.code === 'ECONNREFUSED') {
            console.log('\n❌ PostgreSQL no está ejecutándose.');
            console.log('💡 Soluciones:');
            console.log('1. Inicia el servicio: net start postgresql-x64-17');
            console.log('2. O usa pgAdmin para iniciar PostgreSQL');
        } else if (error.code === '28P01') {
            console.log('\n❌ Error de autenticación.');
            console.log('💡 Verifica el usuario y contraseña en el archivo .env');
        }
    } finally {
        await client.end();
    }
}

createDatabase();