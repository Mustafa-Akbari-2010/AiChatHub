const express = require('express')
const app = express()
const pool = require('../utils/pgClient')

app.get('/health', (_,res) => {
    res.status(200).json({message: 'Server is running'})
})

app.get('/db-health', async (_,res) => {
    try {
        await pool.query(`SELECT 1;`)
        res.status(200).json({message: 'DB is Active.'})
    }
    catch (err) {
        console.error(err)
        res.status(500).json({message: "DB Error", code: err?.code || null})
    }
})

module.exports = app
