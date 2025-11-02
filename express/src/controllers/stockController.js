const prisma = require("../config/prisma");
const {
  successResponse,
  errorResponse,
  paginationResponse,
} = require("../utils/response");
const { calculatePagination } = require("../utils/helpers");

// @desc    Get all stocks
// @route   GET /api/stocks
// @access  Private
exports.getStocks = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      divisionId,
      categoryId,
      lowStock,
    } = req.query;

    const where = {};

    // Filter by division (jika user bukan admin, hanya lihat divisinya)
    if (req.user.role !== "ADMIN") {
      where.divisionId = req.user.divisionId;
    } else if (divisionId) {
      where.divisionId = parseInt(divisionId);
    }

    // Filter by category
    if (categoryId) {
      where.item = {
        categoryId: parseInt(categoryId),
      };
    }

    // Filter by search
    if (search) {
      where.item = {
        ...where.item,
        OR: [
          { code: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
        ],
      };
    }

    const pagination = calculatePagination(
      page,
      limit,
      await prisma.stock.count({ where })
    );

    let stocks = await prisma.stock.findMany({
      where,
      skip: pagination.skip,
      take: pagination.limit,
      orderBy: { updatedAt: "desc" },
      include: {
        item: {
          include: {
            category: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        division: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    // Filter low stock jika diminta
    if (lowStock === "true") {
      stocks = stocks.filter((stock) => stock.quantity < stock.item.minStock);
    }

    // Add status to each stock
    stocks = stocks.map((stock) => ({
      ...stock,
      status: stock.quantity < stock.item.minStock ? "Low Stock" : "Normal",
    }));

    return paginationResponse(
      res,
      "Data stock berhasil diambil",
      stocks,
      pagination
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Get stocks by division
// @route   GET /api/stocks/division/:divisionId
// @access  Private
exports.getStockByDivision = async (req, res, next) => {
  try {
    const divisionId = parseInt(req.params.divisionId);

    // Check authorization
    if (req.user.role !== "ADMIN" && req.user.divisionId !== divisionId) {
      return errorResponse(
        res,
        "Anda tidak memiliki akses ke stock divisi lain",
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

    const stocks = await prisma.stock.findMany({
      where: { divisionId },
      include: {
        item: {
          include: {
            category: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Calculate summary
    const summary = {
      totalItems: stocks.length,
      totalQuantity: stocks.reduce((sum, stock) => sum + stock.quantity, 0),
      lowStockItems: stocks.filter(
        (stock) => stock.quantity < stock.item.minStock
      ).length,
    };

    return successResponse(res, "Data stock divisi berhasil diambil", {
      division,
      stocks,
      summary,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get stocks by item
// @route   GET /api/stocks/item/:itemId
// @access  Private
exports.getStockByItem = async (req, res, next) => {
  try {
    const itemId = parseInt(req.params.itemId);

    // Check item exists
    const item = await prisma.item.findUnique({
      where: { id: itemId },
      include: {
        category: true,
      },
    });

    if (!item) {
      return errorResponse(res, "Barang tidak ditemukan", 404);
    }

    const stocks = await prisma.stock.findMany({
      where: { itemId },
      include: {
        division: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Calculate total stock
    const totalStock = stocks.reduce((sum, stock) => sum + stock.quantity, 0);

    return successResponse(res, "Data stock barang berhasil diambil", {
      item,
      totalStock,
      stockByDivision: stocks,
      status: totalStock < item.minStock ? "Low Stock" : "Normal",
    });
  } catch (error) {
    next(error);
  }
};
