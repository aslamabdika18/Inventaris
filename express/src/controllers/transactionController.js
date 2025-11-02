const Joi = require("joi");
const prisma = require("../config/prisma");
const {
  successResponse,
  errorResponse,
  paginationResponse,
} = require("../utils/response");
const { calculatePagination, generateCode } = require("../utils/helpers");

// Validation Schema
const transactionSchema = Joi.object({
  type: Joi.string().valid("IN", "OUT", "ADJUST").required().messages({
    "any.only": "Tipe transaksi harus IN, OUT, atau ADJUST",
    "any.required": "Tipe transaksi wajib diisi",
  }),
  divisionId: Joi.number().required().messages({
    "number.base": "Divisi harus berupa angka",
    "any.required": "Divisi wajib dipilih",
  }),
  date: Joi.date().default(() => new Date()),
  notes: Joi.string().allow("", null),
  items: Joi.array()
    .items(
      Joi.object({
        itemId: Joi.number().required(),
        quantity: Joi.number().integer().min(1).required(),
        notes: Joi.string().allow("", null),
      })
    )
    .min(1)
    .required()
    .messages({
      "array.min": "Minimal harus ada 1 barang",
      "any.required": "Items wajib diisi",
    }),
});

// @desc    Get all transactions
// @route   GET /api/transactions
// @access  Private
exports.getTransactions = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      type,
      divisionId,
      startDate,
      endDate,
    } = req.query;

    const where = {};

    // Filter by division (jika user bukan admin, hanya lihat divisinya)
    if (req.user.role !== "ADMIN") {
      where.divisionId = req.user.divisionId;
    } else if (divisionId) {
      where.divisionId = parseInt(divisionId);
    }

    // Filter by type
    if (type) {
      where.type = type;
    }

    // Filter by search (transaction code)
    if (search) {
      where.transactionCode = {
        contains: search,
        mode: "insensitive",
      };
    }

    // Filter by date range
    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lte = new Date(endDate);
      }
    }

    const pagination = calculatePagination(
      page,
      limit,
      await prisma.transaction.count({ where })
    );

    const transactions = await prisma.transaction.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: { createdAt: "desc" },
      include: {
        division: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        details: {
          include: {
            item: {
              select: {
                id: true,
                code: true,
                name: true,
                unit: true,
              },
            },
          },
        },
      },
    });

    return paginationResponse(
      res,
      "Data transaksi berhasil diambil",
      transactions,
      pagination
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get single transaction
// @route   GET /api/transactions/:id
// @access  Private
exports.getTransaction = async (req, res, next) => {
  try {
    const transaction = await prisma.transaction.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        division: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        details: {
          include: {
            item: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    });

    if (!transaction) {
      return errorResponse(res, "Transaksi tidak ditemukan", 404);
    }

    // Check authorization
    if (
      req.user.role !== "ADMIN" &&
      req.user.divisionId !== transaction.divisionId
    ) {
      return errorResponse(
        res,
        "Anda tidak memiliki akses ke transaksi divisi lain",
        403
      );
    }

    return successResponse(res, "Data transaksi berhasil diambil", transaction);
  } catch (error) {
    next(error);
  }
};

// @desc    Create transaction
// @route   POST /api/transactions
// @access  Private (Admin & Staff)
exports.createTransaction = async (req, res, next) => {
  try {
    // Validasi input
    const { error, value } = transactionSchema.validate(req.body);
    if (error) {
      return errorResponse(res, error.details[0].message, 400);
    }

    const { type, divisionId, date, notes, items } = value;

    // Check authorization (staff hanya bisa transaksi di divisinya)
    if (req.user.role === "STAFF" && req.user.divisionId !== divisionId) {
      return errorResponse(
        res,
        "Anda hanya bisa membuat transaksi untuk divisi Anda",
        403
      );
    }

    // Check division exists
    const division = await prisma.division.findUnique({
      where: { id: divisionId },
    });

    if (!division) {
      return errorResponse(res, "Divisi tidak ditemukan", 404);
    }

    // Validate all items exist
    const itemIds = items.map((item) => item.itemId);
    const existingItems = await prisma.item.findMany({
      where: { id: { in: itemIds } },
    });

    if (existingItems.length !== itemIds.length) {
      return errorResponse(res, "Beberapa barang tidak ditemukan", 404);
    }

    // Validate stock for OUT transactions
    if (type === "OUT") {
      for (const item of items) {
        const stock = await prisma.stock.findUnique({
          where: {
            itemId_divisionId: {
              itemId: item.itemId,
              divisionId,
            },
          },
        });

        if (!stock || stock.quantity < item.quantity) {
          const itemData = existingItems.find((i) => i.id === item.itemId);
          return errorResponse(
            res,
            `Stock ${itemData.name} tidak mencukupi`,
            400
          );
        }
      }
    }

    // Generate transaction code
    const transactionCode = generateCode("TRX");

    // Create transaction with details (using transaction)
    const transaction = await prisma.$transaction(async (tx) => {
      // Create transaction
      const newTransaction = await tx.transaction.create({
        data: {
          transactionCode,
          type,
          divisionId,
          userId: req.user.id,
          date,
          notes,
          details: {
            create: items.map((item) => ({
              itemId: item.itemId,
              quantity: item.quantity,
              notes: item.notes,
            })),
          },
        },
        include: {
          division: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          details: {
            include: {
              item: true,
            },
          },
        },
      });

      // Update stock for each item
      for (const item of items) {
        const existingStock = await tx.stock.findUnique({
          where: {
            itemId_divisionId: {
              itemId: item.itemId,
              divisionId,
            },
          },
        });

        let newQuantity = 0;

        if (type === "IN") {
          newQuantity = (existingStock?.quantity || 0) + item.quantity;
        } else if (type === "OUT") {
          newQuantity = existingStock.quantity - item.quantity;
        } else if (type === "ADJUST") {
          newQuantity = item.quantity;
        }

        // Upsert stock
        await tx.stock.upsert({
          where: {
            itemId_divisionId: {
              itemId: item.itemId,
              divisionId,
            },
          },
          update: {
            quantity: newQuantity,
          },
          create: {
            itemId: item.itemId,
            divisionId,
            quantity: newQuantity,
          },
        });
      }

      return newTransaction;
    });

    return successResponse(res, "Transaksi berhasil dibuat", transaction, 201);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete transaction
// @route   DELETE /api/transactions/:id
// @access  Private (Admin only)
exports.deleteTransaction = async (req, res, next) => {
  try {
    const transactionId = parseInt(req.params.id);

    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
      include: {
        details: true,
      },
    });

    if (!transaction) {
      return errorResponse(res, "Transaksi tidak ditemukan", 404);
    }

    // Reverse stock changes and delete transaction
    await prisma.$transaction(async (tx) => {
      // Reverse stock for each item
      for (const detail of transaction.details) {
        const stock = await tx.stock.findUnique({
          where: {
            itemId_divisionId: {
              itemId: detail.itemId,
              divisionId: transaction.divisionId,
            },
          },
        });

        if (stock) {
          let newQuantity = stock.quantity;

          if (transaction.type === "IN") {
            newQuantity = stock.quantity - detail.quantity;
          } else if (transaction.type === "OUT") {
            newQuantity = stock.quantity + detail.quantity;
          }

          // Ensure quantity doesn't go negative
          if (newQuantity < 0) {
            throw new Error(
              "Tidak dapat menghapus transaksi, stock akan menjadi negatif"
            );
          }

          await tx.stock.update({
            where: {
              itemId_divisionId: {
                itemId: detail.itemId,
                divisionId: transaction.divisionId,
              },
            },
            data: {
              quantity: newQuantity,
            },
          });
        }
      }

      // Delete transaction (cascade will delete details)
      await tx.transaction.delete({
        where: { id: transactionId },
      });
    });

    return successResponse(res, "Transaksi berhasil dihapus");
  } catch (error) {
    if (error.message.includes("stock akan menjadi negatif")) {
      return errorResponse(res, error.message, 400);
    }
    next(error);
  }
};
