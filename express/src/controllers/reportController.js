const prisma = require("../config/prisma");
const { successResponse, errorResponse } = require("../utils/response");
const { exportStockReport, exportToExcel } = require("../utils/exportExcel");
const moment = require("moment");

// @desc    Get dashboard statistics
// @route   GET /api/reports/dashboard
// @access  Private
exports.getDashboardStats = async (req, res, next) => {
  try {
    const where = {};

    // Filter by division jika bukan admin
    if (req.user.role !== "ADMIN") {
      where.divisionId = req.user.divisionId;
    }

    // Total Items
    const totalItems = await prisma.item.count();

    // Total Stock
    const stocks = await prisma.stock.findMany({
      where,
      include: {
        item: true,
      },
    });

    const totalStock = stocks.reduce((sum, stock) => sum + stock.quantity, 0);
    const lowStockItems = stocks.filter(
      (stock) => stock.quantity < stock.item.minStock
    ).length;

    // Total Divisions
    const totalDivisions = await prisma.division.count({
      where: { isActive: true },
    });

    // Total Users
    const totalUsers = await prisma.user.count({
      where: { isActive: true },
    });

    // Total Categories
    const totalCategories = await prisma.category.count();

    // Recent Transactions (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentTransactions = await prisma.transaction.count({
      where: {
        ...where,
        createdAt: {
          gte: sevenDaysAgo,
        },
      },
    });

    // Transactions by type (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const transactionsByType = await prisma.transaction.groupBy({
      by: ["type"],
      where: {
        ...where,
        createdAt: {
          gte: thirtyDaysAgo,
        },
      },
      _count: {
        type: true,
      },
    });

    // Top 5 items with highest stock
    const topItems = await prisma.stock.findMany({
      where,
      include: {
        item: {
          include: {
            category: true,
          },
        },
        division: true,
      },
      orderBy: {
        quantity: "desc",
      },
      take: 5,
    });

    // Low stock items
    const lowStockItemsList = stocks
      .filter((stock) => stock.quantity < stock.item.minStock)
      .map((stock) => ({
        id: stock.item.id,
        code: stock.item.code,
        name: stock.item.name,
        currentStock: stock.quantity,
        minStock: stock.item.minStock,
        difference: stock.item.minStock - stock.quantity,
      }))
      .slice(0, 5);

    const stats = {
      overview: {
        totalItems,
        totalStock,
        lowStockItems,
        totalDivisions,
        totalUsers,
        totalCategories,
        recentTransactions,
      },
      transactionsByType: transactionsByType.map((t) => ({
        type: t.type,
        count: t._count.type,
      })),
      topItems: topItems.map((stock) => ({
        item: {
          id: stock.item.id,
          code: stock.item.code,
          name: stock.item.name,
          category: stock.item.category.name,
        },
        quantity: stock.quantity,
        division: stock.division.name,
      })),
      lowStockItems: lowStockItemsList,
    };

    return successResponse(res, "Data dashboard berhasil diambil", stats);
  } catch (error) {
    next(error);
  }
};

// @desc    Export stock report to Excel
// @route   GET /api/reports/stock/export
// @access  Private
exports.exportStockReport = async (req, res, next) => {
  try {
    const { divisionId, categoryId, lowStock } = req.query;

    const where = {};

    // Filter by division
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

    let stocks = await prisma.stock.findMany({
      where,
      include: {
        item: {
          include: {
            category: true,
          },
        },
        division: true,
      },
      orderBy: {
        updatedAt: "desc",
      },
    });

    // Filter low stock
    if (lowStock === "true") {
      stocks = stocks.filter((stock) => stock.quantity < stock.item.minStock);
    }

    // Generate Excel
    const workbook = await exportStockReport(stocks);

    // Set headers for download
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=Laporan_Stock_${moment().format("YYYYMMDD")}.xlsx`
    );

    // Send file
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

// @desc    Export transaction report to Excel
// @route   GET /api/reports/transaction/export
// @access  Private
exports.exportTransactionReport = async (req, res, next) => {
  try {
    const { divisionId, type, startDate, endDate } = req.query;

    const where = {};

    // Filter by division
    if (req.user.role !== "ADMIN") {
      where.divisionId = req.user.divisionId;
    } else if (divisionId) {
      where.divisionId = parseInt(divisionId);
    }

    // Filter by type
    if (type) {
      where.type = type;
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

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        division: true,
        user: {
          select: {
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
      orderBy: {
        date: "desc",
      },
    });

    // Prepare data for Excel
    const data = [];
    transactions.forEach((transaction) => {
      transaction.details.forEach((detail) => {
        data.push({
          kodeTransaksi: transaction.transactionCode,
          tanggal: moment(transaction.date).format("DD/MM/YYYY"),
          tipe: transaction.type,
          divisi: transaction.division.name,
          kodeBarang: detail.item.code,
          namaBarang: detail.item.name,
          quantity: detail.quantity,
          unit: detail.item.unit,
          user: transaction.user.name,
          catatan: detail.notes || "-",
        });
      });
    });

    const columns = [
      { header: "Kode Transaksi", key: "kodeTransaksi", width: 20 },
      { header: "Tanggal", key: "tanggal", width: 15 },
      { header: "Tipe", key: "tipe", width: 10 },
      { header: "Divisi", key: "divisi", width: 20 },
      { header: "Kode Barang", key: "kodeBarang", width: 15 },
      { header: "Nama Barang", key: "namaBarang", width: 30 },
      { header: "Quantity", key: "quantity", width: 10 },
      { header: "Unit", key: "unit", width: 10 },
      { header: "User", key: "user", width: 20 },
      { header: "Catatan", key: "catatan", width: 30 },
    ];

    const workbook = await exportToExcel(data, columns, "Laporan Transaksi");

    // Set headers for download
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=Laporan_Transaksi_${moment().format(
        "YYYYMMDD"
      )}.xlsx`
    );

    // Send file
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};
