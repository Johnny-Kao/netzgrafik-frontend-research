const base = require("./karma.conf.cjs");
module.exports = function(config) {
  base(config);
  config.set({client:{clearContext:false,jasmine:{random:false}},browserNoActivityTimeout:120000});
};
