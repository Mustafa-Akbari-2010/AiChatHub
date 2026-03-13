const nodemailer = require('nodemailer')

const hasSmtpConfig = () =>
    Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS)

const getTransporter = () => {
    if (!hasSmtpConfig()) {
        return null
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    })
}

const sendVerificationEmail = async (email, fullName, token, code) => {
    const appBaseUrl = process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 8000}`
    const verifyUrl = `${appBaseUrl}/auth/verify-email?token=${encodeURIComponent(token)}`
    const from = process.env.EMAIL_FROM || process.env.SMTP_USER || 'no-reply@example.com'
    const transporter = getTransporter()
    const verifyCode = String(code || '').trim()

    if (!transporter) {
        console.log(`[MAILER] SMTP is not configured. Verification link for ${email}: ${verifyUrl}`)
        if (verifyCode) {
            console.log(`[MAILER] Verification code for ${email}: ${verifyCode}`)
        }
        return { sent: false, reason: 'smtp_not_configured', verifyUrl, verifyCode }
    }

    await transporter.sendMail({
        from,
        to: email,
        subject: 'Verify your email address',
        text: `Hi ${fullName},

Use this verification code: ${verifyCode || '(not available)'}

Or verify with this link:
${verifyUrl}
`,
        html: `<p>Hi ${fullName},</p>
<p>Your verification code is:</p>
<p style="font-size:24px;font-weight:700;letter-spacing:4px">${verifyCode || 'N/A'}</p>
<p>You can also verify using this link:</p>
<p><a href="${verifyUrl}">${verifyUrl}</a></p>`
    })

    return { sent: true, verifyUrl }
}

module.exports = {
    sendVerificationEmail
}
