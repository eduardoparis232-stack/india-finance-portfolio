"use strict";
const fs = require("node:fs");
const Engine = require("../web/engine.js");
const data = JSON.parse(fs.readFileSync(0,"utf8"));
const threshold = Engine.chooseThreshold(data.bins,100,5,1);
process.stdout.write(JSON.stringify({
  portfolios:data.specs.map(s=>Engine.portfolio(s)),
  threshold,
  confusion:Engine.confusion(data.bins,threshold)
}));
