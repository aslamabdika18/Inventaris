const moment = require("moment");
require("moment/locale/id");

moment.locale("id");

exports.generateCode = (prefix) => {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");
  return `${prefix}${timestamp}${random}`;
};

exports.formatDate = (date, format = "DD MMMM YYYY") => {
  return moment(date).format(format);
};

exports.calculatePagination = (page, limit, total) => {
  const currentPage = parseInt(page) || 1;
  const perPage = parseInt(limit) || 10;
  const totalPages = Math.ceil(total / perPage);
  const skip = (currentPage - 1) * perPage;

  return {
    total,
    page: currentPage,
    limit: perPage,
    pages: totalPages,
    skip,
  };
};
