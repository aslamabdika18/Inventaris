const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const Joi = require("joi");
const prisma = require("../config/prisma");
const { successResponse, errorResponse } = require("../utils/response");

// Validation Schemas
const registerSchema = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Nama wajib diisi",
    "any.required": "Nama wajib diisi",
  }),
  email: Joi.string().email().required().messages({
    "string.email": "Email tidak valid",
    "string.empty": "Email wajib diisi",
    "any.required": "Email wajib diisi",
  }),
  password: Joi.string().min(6).required().messages({
    "string.min": "Password minimal 6 karakter",
    "string.empty": "Password wajib diisi",
    "any.required": "Password wajib diisi",
  }),
  role: Joi.string().valid("ADMIN", "STAFF", "VIEWER").default("STAFF"),
  divisionId: Joi.number().required().messages({
    "number.base": "Divisi harus berupa angka",
    "any.required": "Divisi wajib dipilih",
  }),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    "string.email": "Email tidak valid",
    "string.empty": "Email wajib diisi",
    "any.required": "Email wajib diisi",
  }),
  password: Joi.string().required().messages({
    "string.empty": "Password wajib diisi",
    "any.required": "Password wajib diisi",
  }),
});

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public (atau bisa diubah jadi Admin only)
exports.register = async (req, res, next) => {
  try {
    // Validasi input
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { name, email, password, role, divisionId } = value;

    // Cek email sudah ada
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return errorResponse(res, "Email sudah terdaftar", 400);
    }

    // Cek divisi exists
    const division = await prisma.division.findUnique({
      where: { id: divisionId },
    });

    if (!division) {
      return errorResponse(res, "Divisi tidak ditemukan", 404);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        divisionId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        division: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        createdAt: true,
      },
    });

    // Generate token
    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        divisionId: user.division.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    return successResponse(res, "Registrasi berhasil", { user, token }, 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    // Validasi input
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { email, password } = value;

    // Cek user exists
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        division: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    if (!user) {
      return errorResponse(res, "Email atau password salah", 401);
    }

    // Cek user aktif
    if (!user.isActive) {
      return errorResponse(res, "Akun Anda tidak aktif", 401);
    }

    // Cek password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return errorResponse(res, "Email atau password salah", 401);
    }

    // Generate token
    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        divisionId: user.division.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    // Remove password from response
    delete user.password;

    return successResponse(res, "Login berhasil", { user, token });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        division: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return errorResponse(res, "User tidak ditemukan", 404);
    }

    return successResponse(res, "Data user berhasil diambil", user);
  } catch (error) {
    next(error);
  }
};
