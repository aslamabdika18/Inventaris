const Joi = require("joi");
const prisma = require("../config/prisma");
const {
  successResponse,
  errorResponse,
  paginationResponse,
} = require("../utils/response");
const { calculatePagination } = require("../utils/helpers");

// Validation Schema
const categorySchema = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Nama kategori wajib diisi",
    "any.required": "Nama kategori wajib diisi",
  }),
  code: Joi.string().uppercase().required().messages({
    "string.empty": "Kode kategori wajib diisi",
    "any.required": "Kode kategori wajib diisi",
  }),
  description: Joi.string().allow("", null),
});

// @desc    Get all categories
// @route   GET /api/categories
// @access  Private
exports.getCategories = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    const where = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
      ];
    }

    const pagination = calculatePagination(
      page,
      limit,
      await prisma.category.count({ where })
    );

    const categories = await prisma.category.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });

    return paginationResponse(
      res,
      "Data kategori berhasil diambil",
      categories,
      pagination
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get single category
// @route   GET /api/categories/:id
// @access  Private
exports.getCategory = async (req, res, next) => {
  try {
    const category = await prisma.category.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        items: {
          select: {
            id: true,
            code: true,
            name: true,
            unit: true,
          },
        },
        _count: {
          select: { items: true },
        },
      },
    });

    if (!category) {
      return errorResponse(res, "Kategori tidak ditemukan", 404);
    }

    return successResponse(res, "Data kategori berhasil diambil", category);
  } catch (error) {
    next(error);
  }
};

// @desc    Create category
// @route   POST /api/categories
// @access  Private (Admin only)
exports.createCategory = async (req, res, next) => {
  try {
    // Validasi input
    const { error, value } = categorySchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { name, code, description } = value;

    // Cek kode sudah ada
    const existingCategory = await prisma.category.findUnique({
      where: { code },
    });

    if (existingCategory) {
      return errorResponse(res, "Kode kategori sudah digunakan", 400);
    }

    // Create category
    const category = await prisma.category.create({
      data: { name, code, description },
    });

    return successResponse(res, "Kategori berhasil ditambahkan", category, 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private (Admin only)
exports.updateCategory = async (req, res, next) => {
  try {
    const categoryId = parseInt(req.params.id);

    // Cek category exists
    const existingCategory = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!existingCategory) {
      return errorResponse(res, "Kategori tidak ditemukan", 404);
    }

    // Validasi input
    const { error, value } = categorySchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { name, code, description } = value;

    // Cek kode sudah digunakan kategori lain
    if (code !== existingCategory.code) {
      const duplicateCode = await prisma.category.findUnique({
        where: { code },
      });

      if (duplicateCode) {
        return errorResponse(res, "Kode kategori sudah digunakan", 400);
      }
    }

    // Update category
    const category = await prisma.category.update({
      where: { id: categoryId },
      data: { name, code, description },
    });

    return successResponse(res, "Kategori berhasil diupdate", category);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private (Admin only)
exports.deleteCategory = async (req, res, next) => {
  try {
    const categoryId = parseInt(req.params.id);

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });

    if (!category) {
      return errorResponse(res, "Kategori tidak ditemukan", 404);
    }

    // Cek apakah kategori masih punya barang
    if (category._count.items > 0) {
      return errorResponse(
        res,
        "Tidak dapat menghapus kategori yang masih memiliki barang",
        400
      );
    }

    // Delete category
    await prisma.category.delete({
      where: { id: categoryId },
    });

    return successResponse(res, "Kategori berhasil dihapus");
  } catch (error) {
    next(error);
  }
};
