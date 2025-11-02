const Joi = require("joi");
const prisma = require("../config/prisma");
const {
  successResponse,
  errorResponse,
  paginationResponse,
} = require("../utils/response");
const { calculatePagination } = require("../utils/helpers");

// Validation Schema
const divisionSchema = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Nama divisi wajib diisi",
    "any.required": "Nama divisi wajib diisi",
  }),
  code: Joi.string().uppercase().required().messages({
    "string.empty": "Kode divisi wajib diisi",
    "any.required": "Kode divisi wajib diisi",
  }),
  description: Joi.string().allow("", null),
  isActive: Joi.boolean().default(true),
});

// @desc    Get all divisions
// @route   GET /api/divisions
// @access  Private
exports.getDivisions = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, isActive } = req.query;

    const where = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
      ];
    }

    if (isActive !== undefined) {
      where.isActive = isActive === "true";
    }

    const pagination = calculatePagination(
      page,
      limit,
      await prisma.division.count({ where })
    );

    const divisions = await prisma.division.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            users: true,
            stocks: true,
          },
        },
      },
    });

    return paginationResponse(
      res,
      "Data divisi berhasil diambil",
      divisions,
      pagination
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get single division
// @route   GET /api/divisions/:id
// @access  Private
exports.getDivision = async (req, res, next) => {
  try {
    const division = await prisma.division.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        _count: {
          select: {
            stocks: true,
            transactions: true,
          },
        },
      },
    });

    if (!division) {
      return errorResponse(res, "Divisi tidak ditemukan", 404);
    }

    return successResponse(res, "Data divisi berhasil diambil", division);
  } catch (error) {
    next(error);
  }
};

// @desc    Create division
// @route   POST /api/divisions
// @access  Private (Admin only)
exports.createDivision = async (req, res, next) => {
  try {
    // Validasi input
    const { error, value } = divisionSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { name, code, description, isActive } = value;

    // Cek kode sudah ada
    const existingDivision = await prisma.division.findUnique({
      where: { code },
    });

    if (existingDivision) {
      return errorResponse(res, "Kode divisi sudah digunakan", 400);
    }

    // Create division
    const division = await prisma.division.create({
      data: { name, code, description, isActive },
    });

    return successResponse(res, "Divisi berhasil ditambahkan", division, 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Update division
// @route   PUT /api/divisions/:id
// @access  Private (Admin only)
exports.updateDivision = async (req, res, next) => {
  try {
    const divisionId = parseInt(req.params.id);

    // Cek division exists
    const existingDivision = await prisma.division.findUnique({
      where: { id: divisionId },
    });

    if (!existingDivision) {
      return errorResponse(res, "Divisi tidak ditemukan", 404);
    }

    // Validasi input
    const { error, value } = divisionSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { name, code, description, isActive } = value;

    // Cek kode sudah digunakan divisi lain
    if (code !== existingDivision.code) {
      const duplicateCode = await prisma.division.findUnique({
        where: { code },
      });

      if (duplicateCode) {
        return errorResponse(res, "Kode divisi sudah digunakan", 400);
      }
    }

    // Update division
    const division = await prisma.division.update({
      where: { id: divisionId },
      data: { name, code, description, isActive },
    });

    return successResponse(res, "Divisi berhasil diupdate", division);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete division
// @route   DELETE /api/divisions/:id
// @access  Private (Admin only)
exports.deleteDivision = async (req, res, next) => {
  try {
    const divisionId = parseInt(req.params.id);

    const division = await prisma.division.findUnique({
      where: { id: divisionId },
      include: {
        _count: {
          select: {
            users: true,
            stocks: true,
            transactions: true,
          },
        },
      },
    });

    if (!division) {
      return errorResponse(res, "Divisi tidak ditemukan", 404);
    }

    // Cek apakah divisi masih punya user
    if (division._count.users > 0) {
      return errorResponse(
        res,
        "Tidak dapat menghapus divisi yang masih memiliki user",
        400
      );
    }

    // Cek apakah divisi masih punya stock
    if (division._count.stocks > 0) {
      return errorResponse(
        res,
        "Tidak dapat menghapus divisi yang masih memiliki stock",
        400
      );
    }

    // Delete division
    await prisma.division.delete({
      where: { id: divisionId },
    });

    return successResponse(res, "Divisi berhasil dihapus");
  } catch (error) {
    next(error);
  }
};
