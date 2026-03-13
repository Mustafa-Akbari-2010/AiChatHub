const express = require('express')
const errorHandler = require('../utils/errorHandler')
const pool = require('../utils/pgClient')
const { optionalAuth, requireAuth } = require('../middleware/auth')

const app = express()

const models = [
    { route: 'users', table: 'users', fields: ['email', 'full_name', 'role', 'is_active'], hasUpdatedAt: true },
    { route: 'companies', table: 'companies', fields: ['owner_user_id', 'name', 'slug', 'website_url', 'location', 'description'], hasUpdatedAt: true },
    { route: 'user_profiles', table: 'user_profiles', fields: ['user_id', 'title', 'bio', 'years_experience', 'skills', 'linkedin_url', 'github_url', 'portfolio_url', 'resume_url'], hasUpdatedAt: true },
    { route: 'jobs', table: 'jobs', fields: ['company_id', 'title', 'description', 'employment_type', 'experience_level', 'workplace_type', 'location', 'salary_min', 'salary_max', 'currency', 'is_published', 'published_at', 'application_deadline'], hasUpdatedAt: true },
    { route: 'applications', table: 'applications', fields: ['job_id', 'applicant_user_id', 'cover_letter', 'resume_url', 'status'], hasUpdatedAt: true },
    { route: 'saved_jobs', table: 'saved_jobs', fields: ['user_id', 'job_id'], hasUpdatedAt: false }
]

const pickAllowedFields = (payload, allowedFields) => {
    const clean = {}
    Object.keys(payload || {}).forEach((key) => {
        if (allowedFields.includes(key)) {
            clean[key] = payload[key]
        }
    })
    return clean
}

const isAdmin = (user) => user && user.role === 'admin'
const isEmployer = (user) => user && user.role === 'employer'

const sanitizeRow = (table, row) => {
    if (!row) return row
    if (table !== 'users') return row
    const { password_hash, ...safeRow } = row
    return safeRow
}

const sanitizeRows = (table, rows) => rows.map((row) => sanitizeRow(table, row))

const companyOwnedByUser = async (companyId, userId) => {
    const result = await pool.query(`SELECT id FROM companies WHERE id = $1 AND owner_user_id = $2 LIMIT 1;`, [companyId, userId])
    return Boolean(result.rows[0])
}

const jobOwnedByEmployer = async (jobId, userId) => {
    const result = await pool.query(
        `SELECT j.id
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         WHERE j.id = $1 AND c.owner_user_id = $2
         LIMIT 1;`,
        [jobId, userId]
    )
    return Boolean(result.rows[0])
}

models.forEach((model) => {
    app.get(`/${model.route}`, optionalAuth, async (req, res) => {
        try {
            const limit = Number(req.query.limit) || 50
            const offset = Number(req.query.offset) || 0
            const user = req.user

            if (model.table === 'users') {
                if (!isAdmin(user)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'user_profiles' && !isAdmin(user)) {
                if (!user) {
                    return res.status(401).json({ message: 'Authentication required' })
                }
                const result = await pool.query(
                    `SELECT * FROM user_profiles WHERE user_id = $1 ORDER BY id DESC LIMIT $2 OFFSET $3;`,
                    [user.id, limit, offset]
                )
                return res.json(result.rows)
            }

            if (model.table === 'saved_jobs' && !isAdmin(user)) {
                if (!user) {
                    return res.status(401).json({ message: 'Authentication required' })
                }
                const result = await pool.query(
                    `SELECT * FROM saved_jobs WHERE user_id = $1 ORDER BY id DESC LIMIT $2 OFFSET $3;`,
                    [user.id, limit, offset]
                )
                return res.json(result.rows)
            }

            if (model.table === 'applications' && !isAdmin(user)) {
                if (!user) {
                    return res.status(401).json({ message: 'Authentication required' })
                }

                if (user.role === 'job_seeker') {
                    const result = await pool.query(
                        `SELECT * FROM applications WHERE applicant_user_id = $1 ORDER BY id DESC LIMIT $2 OFFSET $3;`,
                        [user.id, limit, offset]
                    )
                    return res.json(result.rows)
                }

                if (user.role === 'employer') {
                    const result = await pool.query(
                        `SELECT a.*
                         FROM applications a
                         JOIN jobs j ON j.id = a.job_id
                         JOIN companies c ON c.id = j.company_id
                         WHERE c.owner_user_id = $1
                         ORDER BY a.id DESC
                         LIMIT $2 OFFSET $3;`,
                        [user.id, limit, offset]
                    )
                    return res.json(result.rows)
                }

                return res.status(403).json({ message: 'Forbidden' })
            }

            if (model.table === 'jobs' && !isAdmin(user) && !isEmployer(user)) {
                const result = await pool.query(
                    `SELECT * FROM jobs WHERE is_published = true ORDER BY id DESC LIMIT $1 OFFSET $2;`,
                    [limit, offset]
                )
                return res.json(result.rows)
            }

            const result = await pool.query(
                `SELECT * FROM ${model.table} ORDER BY id DESC LIMIT $1 OFFSET $2;`,
                [limit, offset]
            )
            return res.json(sanitizeRows(model.table, result.rows))
        }
        catch (err) {
            return errorHandler(err, res)
        }
    })

    app.get(`/${model.route}/:id`, optionalAuth, async (req, res) => {
        try {
            const id = req.params.id
            const user = req.user

            if (model.table === 'users') {
                if (!user) return res.status(401).json({ message: 'Authentication required' })
                if (!isAdmin(user) && Number(user.id) !== Number(id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'jobs' && (!user || (user.role !== 'admin' && user.role !== 'employer'))) {
                const data = await pool.query(`SELECT * FROM jobs WHERE id = $1 AND is_published = true LIMIT 1;`, [id])
                if (!data.rows[0]) return res.status(404).json({ message: 'Data not found' })
                return res.json(data.rows[0])
            }

            const data = await pool.query(`SELECT * FROM ${model.table} WHERE id = $1;`, [id])
            if (!data.rows[0]) {
                return res.status(404).json({ message: 'Data not found' })
            }

            const row = data.rows[0]

            if (model.table === 'user_profiles' && !isAdmin(user)) {
                if (!user) return res.status(401).json({ message: 'Authentication required' })
                if (Number(row.user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'saved_jobs' && !isAdmin(user)) {
                if (!user) return res.status(401).json({ message: 'Authentication required' })
                if (Number(row.user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'applications' && !isAdmin(user)) {
                if (!user) return res.status(401).json({ message: 'Authentication required' })
                if (user.role === 'job_seeker' && Number(row.applicant_user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
                if (user.role === 'employer') {
                    const owned = await jobOwnedByEmployer(row.job_id, user.id)
                    if (!owned) {
                        return res.status(403).json({ message: 'Forbidden' })
                    }
                }
            }

            return res.json(sanitizeRow(model.table, row))
        }
        catch (err) {
            return errorHandler(err, res)
        }
    })

    app.post(`/${model.route}`, requireAuth, async (req, res) => {
        try {
            const user = req.user
            if (model.table === 'users') {
                return res.status(405).json({ message: 'Use /auth/register for creating users' })
            }

            if (model.table === 'companies' && !['employer', 'admin'].includes(user.role)) {
                return res.status(403).json({ message: 'Forbidden' })
            }

            if (model.table === 'jobs' && !['employer', 'admin'].includes(user.role)) {
                return res.status(403).json({ message: 'Forbidden' })
            }

            if (model.table === 'applications' && !['job_seeker', 'admin'].includes(user.role)) {
                return res.status(403).json({ message: 'Forbidden' })
            }

            const payload = pickAllowedFields(req.body, model.fields)

            if (model.table === 'companies' && user.role === 'employer') {
                payload.owner_user_id = user.id
            }

            if (model.table === 'jobs' && user.role === 'employer') {
                const ownsCompany = await companyOwnedByUser(payload.company_id, user.id)
                if (!ownsCompany) {
                    return res.status(403).json({ message: 'You can only create jobs for your own company' })
                }
            }

            if (model.table === 'user_profiles' && !isAdmin(user)) {
                payload.user_id = user.id
            }

            if (model.table === 'applications' && user.role === 'job_seeker') {
                payload.applicant_user_id = user.id
                payload.status = 'submitted'
            }

            if (model.table === 'saved_jobs' && !isAdmin(user)) {
                payload.user_id = user.id
            }

            const keys = Object.keys(payload)
            if (keys.length === 0) {
                return res.status(400).json({ message: 'No valid fields provided for insert' })
            }

            const fields = keys.join(', ')
            const values = keys.map((_, index) => `$${index + 1}`).join(', ')
            const valueParameters = Object.values(payload)

            const result = await pool.query(
                `INSERT INTO ${model.table} (${fields}) VALUES (${values}) RETURNING *;`,
                valueParameters
            )

            return res.status(201).json({
                message: 'Data recorded successfully',
                data: sanitizeRow(model.table, result.rows[0])
            })
        }
        catch (err) {
            return errorHandler(err, res)
        }
    })

    app.put(`/${model.route}/:id`, requireAuth, async (req, res) => {
        try {
            const id = req.params.id
            const user = req.user

            let payload = pickAllowedFields(req.body, model.fields)

            if (model.table === 'users') {
                if (!isAdmin(user) && Number(user.id) !== Number(id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }

                payload = isAdmin(user)
                    ? pickAllowedFields(req.body, ['email', 'full_name', 'role', 'is_active'])
                    : pickAllowedFields(req.body, ['full_name'])
            }

            if (model.table === 'companies' && !isAdmin(user)) {
                if (!isEmployer(user)) return res.status(403).json({ message: 'Forbidden' })
                const current = await pool.query(`SELECT * FROM companies WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                if (Number(current.rows[0].owner_user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
                payload.owner_user_id = user.id
            }

            if (model.table === 'jobs' && !isAdmin(user)) {
                if (!isEmployer(user)) return res.status(403).json({ message: 'Forbidden' })
                const owned = await jobOwnedByEmployer(id, user.id)
                if (!owned) return res.status(403).json({ message: 'Forbidden' })
                if (payload.company_id) {
                    const ownsCompany = await companyOwnedByUser(payload.company_id, user.id)
                    if (!ownsCompany) {
                        return res.status(403).json({ message: 'You can only assign your own company' })
                    }
                }
            }

            if (model.table === 'user_profiles' && !isAdmin(user)) {
                const current = await pool.query(`SELECT * FROM user_profiles WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                if (Number(current.rows[0].user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
                payload.user_id = user.id
            }

            if (model.table === 'applications' && !isAdmin(user)) {
                if (user.role === 'job_seeker') {
                    const current = await pool.query(`SELECT * FROM applications WHERE id = $1 LIMIT 1;`, [id])
                    if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                    if (Number(current.rows[0].applicant_user_id) !== Number(user.id)) {
                        return res.status(403).json({ message: 'Forbidden' })
                    }
                    payload = pickAllowedFields(req.body, ['cover_letter', 'resume_url'])
                    payload.applicant_user_id = user.id
                } else if (user.role === 'employer') {
                    const current = await pool.query(`SELECT * FROM applications WHERE id = $1 LIMIT 1;`, [id])
                    if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                    const owned = await jobOwnedByEmployer(current.rows[0].job_id, user.id)
                    if (!owned) return res.status(403).json({ message: 'Forbidden' })
                    payload = pickAllowedFields(req.body, ['status'])
                } else {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'saved_jobs' && !isAdmin(user)) {
                const current = await pool.query(`SELECT * FROM saved_jobs WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                if (Number(current.rows[0].user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
                payload.user_id = user.id
            }

            const keys = Object.keys(payload)
            if (keys.length === 0) {
                return res.status(400).json({ message: 'No valid fields provided for update' })
            }

            const setClause = keys.map((key, index) => `${key} = $${index + 1}`).join(', ')
            const values = [...Object.values(payload), id]
            const idRoute = `$${keys.length + 1}`

            const updateSql = model.hasUpdatedAt
                ? `UPDATE ${model.table} SET ${setClause}, updated_at = NOW() WHERE id = ${idRoute} RETURNING *;`
                : `UPDATE ${model.table} SET ${setClause} WHERE id = ${idRoute} RETURNING *;`

            const result = await pool.query(updateSql, values)

            if (!result.rows[0]) {
                return res.status(404).json({ message: 'Data not found' })
            }

            return res.json({
                message: 'Data updated successfully',
                data: sanitizeRow(model.table, result.rows[0])
            })
        }
        catch (err) {
            return errorHandler(err, res)
        }
    })

    app.delete(`/${model.route}/:id`, requireAuth, async (req, res) => {
        try {
            const id = req.params.id
            const user = req.user

            if (model.table === 'users') {
                if (!isAdmin(user) && Number(user.id) !== Number(id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'companies' && !isAdmin(user)) {
                const current = await pool.query(`SELECT * FROM companies WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                if (Number(current.rows[0].owner_user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'jobs' && !isAdmin(user)) {
                const owned = await jobOwnedByEmployer(id, user.id)
                if (!owned) return res.status(403).json({ message: 'Forbidden' })
            }

            if (model.table === 'user_profiles' && !isAdmin(user)) {
                const current = await pool.query(`SELECT * FROM user_profiles WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                if (Number(current.rows[0].user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'applications' && !isAdmin(user)) {
                const current = await pool.query(`SELECT * FROM applications WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })

                if (user.role === 'job_seeker') {
                    if (Number(current.rows[0].applicant_user_id) !== Number(user.id)) {
                        return res.status(403).json({ message: 'Forbidden' })
                    }
                } else if (user.role === 'employer') {
                    const owned = await jobOwnedByEmployer(current.rows[0].job_id, user.id)
                    if (!owned) return res.status(403).json({ message: 'Forbidden' })
                } else {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            if (model.table === 'saved_jobs' && !isAdmin(user)) {
                const current = await pool.query(`SELECT * FROM saved_jobs WHERE id = $1 LIMIT 1;`, [id])
                if (!current.rows[0]) return res.status(404).json({ message: 'Data not found' })
                if (Number(current.rows[0].user_id) !== Number(user.id)) {
                    return res.status(403).json({ message: 'Forbidden' })
                }
            }

            const result = await pool.query(`DELETE FROM ${model.table} WHERE id = $1 RETURNING id;`, [id])
            if (!result.rows[0]) {
                return res.status(404).json({ message: 'Data not found' })
            }

            return res.json({ message: 'Data deleted successfully' })
        }
        catch (err) {
            return errorHandler(err, res)
        }
    })
})

module.exports = app
