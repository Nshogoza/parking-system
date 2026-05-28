const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const pool            = require('../db');
const { sendOTPEmail } = require('../services/email');

const router = express.Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────
const generateOTP     = () => Math.floor(100000 + Math.random() * 900000).toString();
const otpExpiresAt    = () => new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

/**
 * @swagger
 * /api/auth/signup:
 *   post:
 *     summary: Register a new user — sends OTP to their email
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [firstName, lastName, email, password, role]
 *             properties:
 *               firstName: { type: string }
 *               lastName:  { type: string }
 *               email:     { type: string, format: email }
 *               password:  { type: string, minLength: 6 }
 *               role:      { type: string, enum: [ADMIN, ATTENDANT] }
 *     responses:
 *       201: { description: OTP sent to email }
 *       400: { description: Validation error }
 *       409: { description: Email already registered }
 */
router.post(
  '/signup',
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { firstName, lastName, email, password } = req.body;
    const role = 'ATTENDANT';

    try {
      const existing = await pool.query('SELECT id, is_verified FROM users WHERE email = $1', [email]);

      if (existing.rows.length > 0) {
        const user = existing.rows[0];
        // Allow re-registration only if still unverified (resend OTP scenario)
        if (user.is_verified) {
          return res.status(409).json({ message: 'Email is already registered.' });
        }
        // Unverified account: regenerate OTP and resend
        const otp = generateOTP();
        await pool.query(
          'UPDATE users SET otp_code=$1, otp_expires_at=$2 WHERE email=$3',
          [otp, otpExpiresAt(), email]
        );
        await sendOTPEmail(email, firstName, otp);
        return res.status(200).json({
          message: 'A new verification code has been sent to your email.',
          email,
        });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const otp = generateOTP();

      await pool.query(
        `INSERT INTO users (first_name, last_name, email, password, role, is_verified, otp_code, otp_expires_at)
         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)`,
        [firstName, lastName, email, hashedPassword, role, otp, otpExpiresAt()]
      );

      await sendOTPEmail(email, firstName, otp);

      res.status(201).json({
        message: 'Account created. Please check your email for the verification code.',
        email,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/verify-otp:
 *   post:
 *     summary: Verify email with the OTP code
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp]
 *             properties:
 *               email: { type: string, format: email }
 *               otp:   { type: string, minLength: 6, maxLength: 6 }
 *     responses:
 *       200: { description: Email verified successfully }
 *       400: { description: Invalid or expired OTP }
 *       404: { description: Account not found }
 */
router.post(
  '/verify-otp',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be a 6-digit code'),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, otp } = req.body;

    try {
      const result = await pool.query(
        'SELECT id, first_name, is_verified, otp_code, otp_expires_at FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ message: 'Account not found.' });
      }

      const user = result.rows[0];

      if (user.is_verified) {
        return res.status(400).json({ message: 'Email is already verified. Please log in.' });
      }

      if (user.otp_code !== otp) {
        return res.status(400).json({ message: 'Invalid verification code.' });
      }

      if (!user.otp_expires_at || new Date() > new Date(user.otp_expires_at)) {
        return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' });
      }

      // Mark as verified and clear the OTP
      await pool.query(
        'UPDATE users SET is_verified=TRUE, otp_code=NULL, otp_expires_at=NULL WHERE id=$1',
        [user.id]
      );

      res.json({ message: 'Email verified successfully. You can now log in.' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/resend-otp:
 *   post:
 *     summary: Resend a fresh OTP to the user's email
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200: { description: OTP resent }
 *       400: { description: Already verified }
 *       404: { description: Account not found }
 */
router.post(
  '/resend-otp',
  [body('email').isEmail().normalizeEmail().withMessage('Valid email is required')],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email } = req.body;

    try {
      const result = await pool.query(
        'SELECT id, first_name, is_verified FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ message: 'Account not found.' });
      }

      const user = result.rows[0];

      if (user.is_verified) {
        return res.status(400).json({ message: 'Email is already verified.' });
      }

      const otp = generateOTP();
      await pool.query(
        'UPDATE users SET otp_code=$1, otp_expires_at=$2 WHERE id=$3',
        [otp, otpExpiresAt(), user.id]
      );

      await sendOTPEmail(email, user.first_name, otp);

      res.json({ message: 'A new verification code has been sent to your email.' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login — returns JWT (email must be verified first)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:    { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200: { description: Login successful, returns token }
 *       400: { description: Validation error }
 *       401: { description: Invalid credentials }
 *       403: { description: Email not verified }
 */
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;

    try {
      const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      if (result.rows.length === 0) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      const user = result.rows[0];

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      if (!user.is_verified) {
        return res.status(403).json({
          message: 'Please verify your email before logging in.',
          email,
          needsVerification: true,
        });
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, firstName: user.first_name, lastName: user.last_name },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
      );

      res.json({
        message: 'Login successful',
        token,
        user: {
          id:        user.id,
          firstName: user.first_name,
          lastName:  user.last_name,
          email:     user.email,
          role:      user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
