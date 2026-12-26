const base = require("./karma.benchmark.cjs");
module.exports = function(config) {
  base(config);
  config.set({client:{clearContext:false,jasmine:{random:false}}});
};
