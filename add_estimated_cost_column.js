const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'pedidos',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

async function addEstimatedCostColumn() {
    const client = await pool.connect();
    
    try {
        console.log('🔄 Agregando columna estimated_cost a la tabla orders...');
        
        // Verificar si la columna ya existe
        const checkColumn = await client.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'orders' AND column_name = 'estimated_cost'
        `);
        
        if (checkColumn.rows.length === 0) {
            // La columna no existe, la agregamos
            await client.query(`
                ALTER TABLE orders 
                ADD COLUMN estimated_cost DECIMAL(10,2) DEFAULT NULL
            `);
            console.log('✅ Columna estimated_cost agregada exitosamente');
        } else {
            console.log('ℹ️ La columna estimated_cost ya existe');
        }
        
    } catch (error) {
        console.error('❌ Error agregando columna:', error);
    } finally {
        client.release();
        await pool.end();
    }
}

addEstimatedCostColumn();