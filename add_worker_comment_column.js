const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'pedidos',
    password: '12345',
    port: 5432
});

async function addWorkerCommentColumn() {
    const client = await pool.connect();
    
    try {
        console.log('🔄 Verificando estructura actual de la tabla orders...');
        
        // Verificar si la columna ya existe
        const checkColumn = await client.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'orders' AND column_name = 'worker_comment'
        `);
        
        if (checkColumn.rows.length > 0) {
            console.log('✅ La columna worker_comment ya existe');
            return;
        }
        
        console.log('➕ Agregando columna worker_comment...');
        
        // Agregar la columna worker_comment
        await client.query(`
            ALTER TABLE orders 
            ADD COLUMN worker_comment TEXT
        `);
        
        console.log('✅ Columna worker_comment agregada exitosamente');
        
        // Verificar la estructura actualizada
        const result = await client.query(`
            SELECT column_name, data_type, is_nullable 
            FROM information_schema.columns 
            WHERE table_name = 'orders'
            ORDER BY ordinal_position
        `);
        
        console.log('\n📋 Estructura actualizada de la tabla orders:');
        console.table(result.rows);
        
    } catch (error) {
        console.error('❌ Error al agregar columna:', error);
    } finally {
        client.release();
        pool.end();
    }
}

addWorkerCommentColumn();