const Joi = require("joi");
const prisma = require("../config/prisma");
const {
  successResponse,
  errorResponse,
  paginationResponse,
} = require("../utils/response");
const { calculatePagination } = require("../utils/helpers");
const fs = require("fs").promises;

// Validation Schema
const itemSchema = Joi.object({
  code: Joi.string().uppercase().required().messages({
    "string.empty": "Kode barang wajib diisi",
    "any.required": "Kode barang wajib diisi",
  }),
  name: Joi.string().required().messages({
    "string.empty": "Nama barang wajib diisi",
    "any.required": "Nama barang wajib diisi",
  }),
  categoryId: Joi.number().required().messages({
    "number.base": "Kategori harus berupa angka",
    "any.required": "Kategori wajib dipilih",
  }),
  unit: Joi.string().required().messages({
    "string.empty": "Unit wajib diisi",
    "any.required": "Unit wajib diisi",
  }),
  description: Joi.string().allow("", null),
  minStock: Joi.number().min(0).default(10).messages({
    "number.min": "Minimal stock tidak boleh negatif",
  }),
});

// @desc    Get all items
// @route   GET /api/items
// @access  Private
exports.getItems = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, categoryId, lowStock } = req.query;

    const where = {};

    if (search) {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
      ];
    }

    if (categoryId) {
      where.categoryId = parseInt(categoryId);
    }

    const pagination = calculatePagination(
      page,
      limit,
      await prisma.item.count({ where })
    );

    let items = await prisma.item.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: { createdAt: "desc" },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        stocks: {
          include: {
            division: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
      },
    });

    // Filter low stock jika diminta
    if (lowStock === "true") {
      items = items.filter((item) => {
        const totalStock = item.stocks.reduce(
          (sum, stock) => sum + stock.quantity,
          0
        );
        return totalStock < item.minStock;
      });
    }

    return paginationResponse(
      res,
      "Data barang berhasil diambil",
      items,
      pagination
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get single item
// @route   GET /api/items/:id
// @access  Private
exports.getItem = async (req, res, next) => {
  try {
    const item = await prisma.item.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        category: true,
        stocks: {
          include: {
            division: true,
          },
        },
      },
    });

    if (!item) {
      return errorResponse(res, "Barang tidak ditemukan", 404);
    }

    return successResponse(res, "Data barang berhasil diambil", item);
  } catch (error) {
    next(error);
  }
};

// @desc    Create item
// @route   POST /api/items
// @access  Private (Admin only)
exports.createItem = async (req, res, next) => {
  try {
    // Validasi input
    const { error, value } = itemSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { code, name, categoryId, unit, description, minStock } = value;

    // Cek kode sudah ada
    const existingItem = await prisma.item.findUnique({
      where: { code },
    });

    if (existingItem) {
      return errorResponse(res, "Kode barang sudah digunakan", 400);
    }

    // Cek category exists
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      return errorResponse(res, "Kategori tidak ditemukan", 404);
    }

    // Handle foto upload (jika ada)
    let photoPath = null;
    if (req.file) {
      photoPath = req.file.path;
    }

    // Create item
    const item = await prisma.item.create({
      data: {
        code,
        name,
        categoryId,
        unit,
        description,
        minStock,
        photo: photoPath,
      },
      include: {
        category: true,
      },
    });

    return successResponse(res, "Barang berhasil ditambahkan", item, 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Update item
// @route   PUT /api/items/:id
// @access  Private (Admin only)
exports.updateItem = async (req, res, next) => {
  try {
    const itemId = parseInt(req.params.id);

    // Cek item exists
    const existingItem = await prisma.item.findUnique({
      where: { id: itemId },
    });

    if (!existingItem) {
      return errorResponse(res, "Barang tidak ditemukan", 404);
    }

    // Validasi input
    const { error, value } = itemSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { code, name, categoryId, unit, description, minStock } = value;

    // Cek kode sudah digunakan barang lain
    if (code !== existingItem.code) {
      const duplicateCode = await prisma.item.findUnique({
        where: { code },
      });

      if (duplicateCode) {
        return errorResponse(res, "Kode barang sudah digunakan", 400);
      }
    }

    // Handle foto upload
    let photoPath = existingItem.photo;
    if (req.file) {
      // Hapus foto lama jika ada
      if (existingItem.photo) {
        try {
          await fs.unlink(existingItem.photo);
        } catch (err) {
          console.error("Error deleting old photo:", err);
        }
      }
      photoPath = req.file.path;
    }

    // Update item
    const item = await prisma.item.update({
      where: { id: itemId },
      data: {
        code,
        name,
        categoryId,
        unit,
        description,
        minStock,
        photo: photoPath,
      },
      include: {
        category: true,
      },
    });

    return successResponse(res, "Barang berhasil diupdate", item);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete item
// @route   DELETE /api/items/:id
// @access  Private (Admin only)
exports.deleteItem = async (req, res, next) => {
  try {
    const itemId = parseInt(req.params.id);

    const item = await prisma.item.findUnique({
      where: { id: itemId },
      include: {
        stocks: true,
        transactionDetails: true,
      },
    });

    if (!item) {
      return errorResponse(res, "Barang tidak ditemukan", 404);
    }

    // Cek apakah item masih memiliki stock
    const hasStock = item.stocks.some((stock) => stock.quantity > 0);
    if (hasStock) {
      return errorResponse(
        res,
        "Tidak dapat menghapus barang yang masih memiliki stock",
        400
      );
    }

    // Cek apakah item pernah ada transaksi
    if (item.transactionDetails.length > 0) {
      return errorResponse(
        res,
        "Tidak dapat menghapus barang yang memiliki riwayat transaksi",
        400
      );
    }

    // Hapus foto jika ada
    if (item.photo) {
      try {
        await fs.unlink(item.photo);
      } catch (err) {
        console.error("Error deleting photo:", err);
      }
    }

    // Delete item
    await prisma.item.delete({
      where: { id: itemId },
    });

    return successResponse(res, "Barang berhasil dihapus");
  } catch (error) {
    next(error);
  }
};
