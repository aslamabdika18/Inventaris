const ExcelJS = require("exceljs");
const moment = require("moment");

exports.exportToExcel = async (data, columns, sheetName = "Sheet1") => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  // Set columns
  worksheet.columns = columns;

  // Style header
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4472C4" },
  };
  worksheet.getRow(1).font = { color: { argb: "FFFFFFFF" }, bold: true };

  // Add data
  data.forEach((item) => {
    worksheet.addRow(item);
  });

  // Auto width columns
  worksheet.columns.forEach((column) => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, (cell) => {
      const columnLength = cell.value ? cell.value.toString().length : 10;
      if (columnLength > maxLength) {
        maxLength = columnLength;
      }
    });
    column.width = maxLength < 10 ? 10 : maxLength + 2;
  });

  return workbook;
};

exports.exportStockReport = async (stocks) => {
  const data = stocks.map((stock) => ({
    kode: stock.item.code,
    nama: stock.item.name,
    kategori: stock.item.category.name,
    divisi: stock.division.name,
    stock: stock.quantity,
    unit: stock.item.unit,
    status: stock.quantity < stock.item.minStock ? "Low Stock" : "Normal",
  }));

  const columns = [
    { header: "Kode Barang", key: "kode", width: 15 },
    { header: "Nama Barang", key: "nama", width: 30 },
    { header: "Kategori", key: "kategori", width: 20 },
    { header: "Divisi", key: "divisi", width: 20 },
    { header: "Stock", key: "stock", width: 10 },
    { header: "Unit", key: "unit", width: 10 },
    { header: "Status", key: "status", width: 15 },
  ];

  return await this.exportToExcel(data, columns, "Laporan Stock");
};
