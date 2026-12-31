const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getExpectedRolePasskey = (role) =>
  role === 'dispatcher'
    ? process.env.DISPATCHER_PASSKEY
    : process.env.RIDER_PASSKEY;

const isPasskeyMatch = (provided, expected) => {
  const providedBuf = Buffer.from(String(provided), 'utf8');
  const expectedBuf = Buffer.from(String(expected), 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
};

/**
 * POST /api/auth/register
 * Registers a new user (dispatcher or rider) after verifying the role's
 * universal passkey from .env, then hashes their personal password with bcrypt.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role, rolePasskey } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const userRole = role || 'rider';

    const expectedPasskey = getExpectedRolePasskey(userRole);
    if (!expectedPasskey) {
      return res.status(500).json({
        success: false,
        message: `${userRole === 'dispatcher' ? 'Dispatcher' : 'Rider'} passkey is not configured on the server`,
      });
    }

    if (!isPasskeyMatch(rolePasskey.trim(), expectedPasskey)) {
      return res.status(403).json({
        success: false,
        message: `Invalid ${userRole} passkey`,
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: userRole,
    });

    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/login
 * Authenticates a user and returns a signed JWT containing id and role.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = { register, login };
