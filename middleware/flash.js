const { format } = require("node:util");

module.exports = (req, res, next) => {
  req.flash = function (type, msg, ...args) {
    if (!this.session) throw new Error("req.flash() requires sessions");

    const messages = (this.session.flash = this.session.flash || {});

    if (type && msg) {
      const queue = (messages[type] = messages[type] || []);
      if (args.length) {
        queue.push(format(msg, ...args));
      } else if (Array.isArray(msg)) {
        queue.push(...msg);
      } else {
        queue.push(msg);
      }
      return queue.length;
    }

    if (type) {
      const result = messages[type] || [];
      delete messages[type];
      return result;
    }

    this.session.flash = {};
    return messages;
  };
  next();
};
