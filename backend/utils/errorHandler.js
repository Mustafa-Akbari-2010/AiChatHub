const errorHandler = (err, res) => {
    console.error(err)

    if (err && err.code === '23505') {
        return res.status(409).json({ message: 'Duplicate value (unique constraint)' })
    }

    if (err && err.code === '23503') {
        return res.status(400).json({ message: 'Invalid reference (foreign key)' })
    }

    if (err && err.code === '22P02') {
        return res.status(400).json({ message: 'Invalid value format' })
    }

    if (err && err.code === '23514') {
        return res.status(400).json({ message: 'Invalid data (check constraint)' })
    }

    if (err && err.code === '28P01') {
        return res.status(500).json({ message: 'Database authentication failed. Check DB user/password.' })
    }

    if (err && err.code === '3D000') {
        return res.status(500).json({ message: 'Database does not exist. Check DATABASE_NAME.' })
    }

    if (err && err.code === '42P01') {
        return res.status(500).json({ message: 'Required table does not exist. Run database schema SQL.' })
    }

    return res.status(500).json({message: 'Database error'})
}


module.exports = errorHandler
