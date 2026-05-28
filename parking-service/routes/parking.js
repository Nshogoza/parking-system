const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const pool = require('../db');
const { verifyToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ─── Helper ───────────────────────────────────────────────────────────────────
const validate = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return false;
  }
  return true;
};

/**
 * @swagger
 * /api/parking/register:
 *   post:
 *     summary: Register a new parking space (ADMIN only)
 *     tags: [Parking]
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, name, totalSpaces, location, feePerHour]
 *             properties:
 *               code:        { type: string }
 *               name:        { type: string }
 *               totalSpaces: { type: integer, minimum: 1 }
 *               location:    { type: string }
 *               feePerHour:  { type: number, minimum: 0 }
 *     responses:
 *       201: { description: Parking space created }
 *       400: { description: Validation error }
 *       403: { description: Admin only }
 *       409: { description: Code already exists }
 */
router.post(
  '/register',
  requireAdmin,
  [
    body('code').trim().notEmpty().withMessage('Parking code is required'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('totalSpaces').isInt({ min: 1 }).withMessage('Total spaces must be a positive integer'),
    body('location').trim().notEmpty().withMessage('Location is required'),
    body('feePerHour').isFloat({ min: 0 }).withMessage('Fee per hour must be >= 0'),
  ],
  async (req, res, next) => {
    if (!validate(req, res)) return;
    const { code, name, totalSpaces, location, feePerHour } = req.body;

    try {
      const exists = await pool.query(
        'SELECT id FROM parking_spaces WHERE code = $1', [code]
      );
      if (exists.rows.length > 0) {
        return res.status(409).json({ message: 'Parking code already exists.' });
      }

      const result = await pool.query(
        `INSERT INTO parking_spaces (code, name, total_spaces, available_spaces, location, fee_per_hour)
         VALUES ($1, $2, $3, $3, $4, $5) RETURNING *`,
        [code, name, totalSpaces, location, feePerHour]
      );

      res.status(201).json({
        message: 'Parking space registered successfully',
        parkingSpace: result.rows[0],
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/parking/available:
 *   get:
 *     summary: List available parking spaces (paginated)
 *     tags: [Parking]
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *     responses:
 *       200: { description: Paginated list of available spaces }
 */
router.get('/available', verifyToken, async (req, res, next) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.max(1, parseInt(req.query.limit) || 10);
  const offset = (page - 1) * limit;

  try {
    const [countResult, dataResult] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM parking_spaces WHERE available_spaces > 0'),
      pool.query(
        'SELECT * FROM parking_spaces WHERE available_spaces > 0 ORDER BY code LIMIT $1 OFFSET $2',
        [limit, offset]
      ),
    ]);

    const total = parseInt(countResult.rows[0].count);

    res.json({
      data: dataResult.rows,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/parking/entry:
 *   post:
 *     summary: Register car entry and generate ticket (ATTENDANT)
 *     tags: [Parking]
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [plateNumber, parkingCode]
 *             properties:
 *               plateNumber: { type: string }
 *               parkingCode: { type: string }
 *     responses:
 *       201: { description: Car entry registered, ticket returned }
 *       400: { description: No spaces available }
 *       404: { description: Parking code not found }
 */
router.post(
  '/entry',
  verifyToken,
  [
    body('plateNumber').trim().notEmpty().withMessage('Plate number is required'),
    body('parkingCode').trim().notEmpty().withMessage('Parking code is required'),
  ],
  async (req, res, next) => {
    if (!validate(req, res)) return;
    const { plateNumber, parkingCode } = req.body;

    // Block if car is already in parking and hasn't exited
    const activeEntry = await pool.query(
      `SELECT ticket_number FROM car_entries WHERE plate_number = $1 AND exit_time IS NULL`,
      [plateNumber.toUpperCase()]
    );
    if (activeEntry.rows.length > 0) {
      return res.status(409).json({
        message: `Vehicle ${plateNumber.toUpperCase()} is already in parking (ticket: ${activeEntry.rows[0].ticket_number}). It must exit before re-entering.`,
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Lock the row to prevent race conditions on concurrent entries
      const spaceResult = await client.query(
        'SELECT * FROM parking_spaces WHERE code = $1 FOR UPDATE',
        [parkingCode]
      );

      if (spaceResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Parking space not found.' });
      }

      const space = spaceResult.rows[0];
      if (space.available_spaces <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'No available spaces in this parking lot.' });
      }

      const ticketNumber = `TKT-${uuidv4().split('-')[0].toUpperCase()}`;
      const entryTime    = new Date();

      const entryResult = await client.query(
        `INSERT INTO car_entries (plate_number, parking_code, entry_time, ticket_number)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [plateNumber.toUpperCase(), parkingCode, entryTime, ticketNumber]
      );

      await client.query(
        'UPDATE parking_spaces SET available_spaces = available_spaces - 1 WHERE code = $1',
        [parkingCode]
      );

      await client.query('COMMIT');

      res.status(201).json({
        message: 'Car entry registered. Please keep your ticket.',
        ticket: {
          ...entryResult.rows[0],
          parkingName: space.name,
          location:    space.location,
          feePerHour:  space.fee_per_hour,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      next(err);
    } finally {
      client.release();
    }
  }
);

/**
 * @swagger
 * /api/parking/exit:
 *   post:
 *     summary: Process car exit and compute billing (ATTENDANT)
 *     tags: [Parking]
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketNumber]
 *             properties:
 *               ticketNumber: { type: string }
 *     responses:
 *       200: { description: Car exited, bill returned }
 *       400: { description: Car already exited }
 *       404: { description: Ticket not found }
 */
router.post(
  '/exit',
  verifyToken,
  [body('ticketNumber').trim().notEmpty().withMessage('Ticket number is required')],
  async (req, res, next) => {
    if (!validate(req, res)) return;
    const { ticketNumber } = req.body;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const entryResult = await client.query(
        `SELECT ce.*, ps.fee_per_hour, ps.name AS parking_name
         FROM car_entries ce
         JOIN parking_spaces ps ON ce.parking_code = ps.code
         WHERE ce.ticket_number = $1
         FOR UPDATE`,
        [ticketNumber]
      );

      if (entryResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Ticket not found.' });
      }

      const entry = entryResult.rows[0];

      if (entry.exit_time) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'This vehicle has already exited.' });
      }

      const exitTime      = new Date();
      const entryTime     = new Date(entry.entry_time);
      const msParked      = exitTime - entryTime;
      const totalHours    = msParked / (1000 * 60 * 60);
      const fullHours     = Math.floor(totalHours);
      const remainder     = totalHours - fullHours;

      // Each partial hour: < 30 min = half price, >= 30 min = full price
      let billableHours;
      if (remainder === 0) {
        billableHours = Math.max(0.5, fullHours); // exactly on the hour, minimum half-hour charge
      } else {
        billableHours = fullHours + (remainder < 0.5 ? 0.5 : 1);
      }

      const hoursParked   = billableHours; // billable units (may be .5)
      const chargedAmount = (billableHours * parseFloat(entry.fee_per_hour)).toFixed(2);

      const updated = await client.query(
        `UPDATE car_entries
         SET exit_time = $1, charged_amount = $2
         WHERE ticket_number = $3
         RETURNING *`,
        [exitTime, chargedAmount, ticketNumber]
      );

      await client.query(
        'UPDATE parking_spaces SET available_spaces = available_spaces + 1 WHERE code = $1',
        [entry.parking_code]
      );

      await client.query('COMMIT');

      res.json({
        message: 'Car exit processed. Thank you!',
        bill: {
          ...updated.rows[0],
          parkingName:    entry.parking_name,
          feePerHour:     entry.fee_per_hour,
          hoursParked,
          chargedAmount,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      next(err);
    } finally {
      client.release();
    }
  }
);

/**
 * @swagger
 * /api/parking/reports:
 *   get:
 *     summary: Fetch entry/exit logs with optional date filter (ADMIN only, paginated)
 *     tags: [Parking]
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: endDate
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *     responses:
 *       200: { description: Paginated report data }
 */
router.get(
  '/reports',
  requireAdmin,
  [
    query('startDate').optional().isISO8601().withMessage('startDate must be a valid date'),
    query('endDate').optional().isISO8601().withMessage('endDate must be a valid date'),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  async (req, res, next) => {
    if (!validate(req, res)) return;

    const page   = Math.max(1, parseInt(req.query.page)  || 1);
    const limit  = Math.max(1, parseInt(req.query.limit) || 10);
    const offset = (page - 1) * limit;
    const { startDate, endDate } = req.query;

    // Build WHERE clause dynamically
    const conditions = [];
    const params     = [];

    if (startDate) {
      params.push(new Date(startDate + 'T00:00:00'));
      conditions.push(`ce.entry_time >= $${params.length}`);
    }
    if (endDate) {
      params.push(new Date(endDate + 'T23:59:59'));
      conditions.push(`ce.entry_time <= $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    try {
      const countResult = await pool.query(
        `SELECT COUNT(*) FROM car_entries ce ${whereClause}`,
        params
      );
      const total = parseInt(countResult.rows[0].count);

      const dataParams = [...params, limit, offset];
      const dataResult = await pool.query(
        `SELECT ce.*, ps.name AS parking_name, ps.location, ps.fee_per_hour
         FROM car_entries ce
         JOIN parking_spaces ps ON ce.parking_code = ps.code
         ${whereClause}
         ORDER BY ce.entry_time DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        dataParams
      );

      res.json({
        data: dataResult.rows,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── CRUD: Parking Spaces ─────────────────────────────────────────────────────

// GET /api/parking/spaces — all spaces (admin, paginated)
router.get('/spaces', requireAdmin, async (req, res, next) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.max(1, parseInt(req.query.limit) || 10);
  const offset = (page - 1) * limit;
  try {
    const [countResult, dataResult] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM parking_spaces'),
      pool.query('SELECT * FROM parking_spaces ORDER BY code LIMIT $1 OFFSET $2', [limit, offset]),
    ]);
    const total = parseInt(countResult.rows[0].count);
    res.json({
      data: dataResult.rows,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) { next(err); }
});

// PUT /api/parking/spaces/:id — update parking space (admin)
router.put(
  '/spaces/:id',
  requireAdmin,
  [
    body('name').optional().trim().notEmpty(),
    body('location').optional().trim().notEmpty(),
    body('totalSpaces').optional().isInt({ min: 1 }),
    body('feePerHour').optional().isFloat({ min: 0 }),
  ],
  async (req, res, next) => {
    if (!validate(req, res)) return;
    const { id } = req.params;
    const { name, location, totalSpaces, feePerHour } = req.body;
    try {
      const existing = await pool.query('SELECT * FROM parking_spaces WHERE id = $1', [id]);
      if (existing.rows.length === 0) return res.status(404).json({ message: 'Parking space not found.' });

      const space = existing.rows[0];
      const result = await pool.query(
        `UPDATE parking_spaces
         SET name=$1, location=$2, total_spaces=$3, fee_per_hour=$4
         WHERE id=$5 RETURNING *`,
        [
          name        || space.name,
          location    || space.location,
          totalSpaces || space.total_spaces,
          feePerHour  !== undefined ? feePerHour : space.fee_per_hour,
          id,
        ]
      );
      res.json({ message: 'Parking space updated.', parkingSpace: result.rows[0] });
    } catch (err) { next(err); }
  }
);

// DELETE /api/parking/spaces/:id — delete parking space (admin)
router.delete('/spaces/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT id FROM parking_spaces WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) return res.status(404).json({ message: 'Parking space not found.' });

    await pool.query('DELETE FROM parking_spaces WHERE id = $1', [req.params.id]);
    res.json({ message: 'Parking space deleted.' });
  } catch (err) { next(err); }
});

// ─── CRUD: Car Entries ────────────────────────────────────────────────────────

// PUT /api/parking/entries/:id — update car entry (admin)
router.put(
  '/entries/:id',
  requireAdmin,
  [
    body('plateNumber').optional().trim().notEmpty(),
    body('entryTime').optional().isISO8601().withMessage('Invalid entry time'),
    body('exitTime').optional().isISO8601().withMessage('Invalid exit time'),
    body('chargedAmount').optional().isFloat({ min: 0 }),
  ],
  async (req, res, next) => {
    if (!validate(req, res)) return;
    const { id } = req.params;
    const { plateNumber, entryTime, exitTime, chargedAmount } = req.body;
    try {
      const existing = await pool.query('SELECT * FROM car_entries WHERE id = $1', [id]);
      if (existing.rows.length === 0) return res.status(404).json({ message: 'Entry not found.' });

      const e = existing.rows[0];
      const result = await pool.query(
        `UPDATE car_entries
         SET plate_number=$1, entry_time=$2, exit_time=$3, charged_amount=$4
         WHERE id=$5 RETURNING *`,
        [
          plateNumber    ? plateNumber.toUpperCase() : e.plate_number,
          entryTime      ? new Date(entryTime)       : e.entry_time,
          exitTime       ? new Date(exitTime)         : e.exit_time,
          chargedAmount  !== undefined ? chargedAmount : e.charged_amount,
          id,
        ]
      );
      res.json({ message: 'Entry updated.', entry: result.rows[0] });
    } catch (err) { next(err); }
  }
);

// DELETE /api/parking/entries/:id — delete car entry (admin)
router.delete('/entries/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query(
      'SELECT ce.*, ps.available_spaces, ps.code FROM car_entries ce JOIN parking_spaces ps ON ce.parking_code = ps.code WHERE ce.id = $1',
      [req.params.id]
    );
    if (existing.rows.length === 0) return res.status(404).json({ message: 'Entry not found.' });

    const entry = existing.rows[0];
    // If car hasn't exited yet, free up the space before deleting
    if (!entry.exit_time) {
      await pool.query('UPDATE parking_spaces SET available_spaces = available_spaces + 1 WHERE code = $1', [entry.parking_code]);
    }
    await pool.query('DELETE FROM car_entries WHERE id = $1', [req.params.id]);
    res.json({ message: 'Entry deleted.' });
  } catch (err) { next(err); }
});

// ─── Reports with status filter ───────────────────────────────────────────────

// GET /api/parking/reports/parked  — cars currently in parking
router.get('/reports/parked', requireAdmin, async (req, res, next) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.max(1, parseInt(req.query.limit) || 10);
  const offset = (page - 1) * limit;
  try {
    const [countResult, dataResult] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM car_entries WHERE exit_time IS NULL'),
      pool.query(
        `SELECT ce.*, ps.name AS parking_name, ps.location, ps.fee_per_hour
         FROM car_entries ce JOIN parking_spaces ps ON ce.parking_code = ps.code
         WHERE ce.exit_time IS NULL
         ORDER BY ce.entry_time DESC LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
    ]);
    const total = parseInt(countResult.rows[0].count);
    res.json({ data: dataResult.rows, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
});

// GET /api/parking/reports/exited — cars that have exited
router.get('/reports/exited', requireAdmin, async (req, res, next) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.max(1, parseInt(req.query.limit) || 10);
  const offset = (page - 1) * limit;
  const { startDate, endDate } = req.query;

  const conditions = ['ce.exit_time IS NOT NULL'];
  const params     = [];
  if (startDate) { params.push(new Date(startDate + 'T00:00:00')); conditions.push(`ce.exit_time >= $${params.length}`); }
  if (endDate)   { params.push(new Date(endDate   + 'T23:59:59')); conditions.push(`ce.exit_time <= $${params.length}`); }
  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  try {
    const [countResult, dataResult] = await Promise.all([
      pool.query(`SELECT COUNT(*) FROM car_entries ce ${whereClause}`, params),
      pool.query(
        `SELECT ce.*, ps.name AS parking_name, ps.location, ps.fee_per_hour
         FROM car_entries ce JOIN parking_spaces ps ON ce.parking_code = ps.code
         ${whereClause}
         ORDER BY ce.exit_time DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = parseInt(countResult.rows[0].count);
    res.json({ data: dataResult.rows, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
});

module.exports = router;
