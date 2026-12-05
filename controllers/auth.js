const User = require("../models/user");

exports.getLogin = (req, res, next) => {
  res.render("auth/login", {
    path: "/login",
    pageTitle: "Login",
    isAuthenticated: false,
  });
};

exports.getSignup = (req, res, next) => {
  res.render("auth/signup", {
    path: "/signup",
    pageTitle: "Signup",
    isAuthenticated: false,
  });
};

exports.postLogin = (req, res, next) => {
  User.findById("6b1193e811ef5f193788b640")
    .then((user) => {
      if (!user) return res.redirect("/login");

      req.session.isLoggedIn = true;
      req.session.userId = user._id.toString();

      req.session.save((err) => {
        if (err) return next(err);
        res.redirect("/");
      });
    })
    .catch(next);
};

exports.postSignup = (req, res, next) => {};

exports.postLogout = (req, res, next) => {
  req.session.destroy((err) => {
    console.log(err);
    res.redirect("/");
  });
};
