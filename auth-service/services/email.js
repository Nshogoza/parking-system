const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,
  port:   parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true', // true = port 465 (SSL), false = 587 (TLS)
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendOTPEmail = async (toEmail, firstName, otp) => {
  await transporter.sendMail({
    from:    `"ParkMS" <${process.env.SMTP_USER}>`,
    to:      toEmail,
    subject: 'Your ParkMS Email Verification Code',
    html: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:480px;margin:auto;padding:40px 32px;border:1px solid #e5e7eb;border-radius:16px;background:#ffffff">
        <div style="text-align:center;margin-bottom:28px">
          <div style="display:inline-block;background:#1e3a8a;color:#ffffff;font-weight:700;font-size:20px;padding:10px 20px;border-radius:10px;letter-spacing:1px">
            ParkMS
          </div>
        </div>

        <h2 style="color:#111827;font-size:22px;margin:0 0 8px">Verify Your Email</h2>
        <p style="color:#374151;margin:0 0 24px">Hi <strong>${firstName}</strong>, welcome to ParkMS! Use the code below to verify your email address.</p>

        <div style="text-align:center;margin:32px 0">
          <div style="display:inline-block;background:#eff6ff;border:2px dashed #3b82f6;border-radius:14px;padding:22px 48px">
            <span style="font-size:40px;font-weight:800;letter-spacing:14px;color:#1e3a8a;font-family:'Courier New',monospace">${otp}</span>
          </div>
          <p style="color:#6b7280;font-size:13px;margin-top:12px">This code expires in <strong>10 minutes</strong>.</p>
        </div>

        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0"/>
        <p style="color:#9ca3af;font-size:12px;text-align:center;margin:0">
          If you did not create a ParkMS account, you can safely ignore this email.
        </p>
      </div>
    `,
  });
};

module.exports = { sendOTPEmail };
