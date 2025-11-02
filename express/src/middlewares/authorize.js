const { errorResponse } = require("../utils/response");

exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return errorResponse(
        res,
        `Role ${req.user.role} tidak memiliki akses ke resource ini`,
        403
      );
    }
    next();
  };
};
