'use strict';

const axios = require('axios');
const Stock = require('../models/Stock');
const crypto = require('crypto');

function hashIP(ip) {
  return crypto.createHash('sha256').update(ip).digest('hex');
}

async function getPrice(symbol) {
  const res = await axios.get(
    `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${symbol}/quote`
  );
  return res.data.latestPrice;
}

module.exports = function (app) {

  app.route('/api/stock-prices')
    .get(async function (req, res){

      try {
        let stocks = req.query.stock;
        let like = req.query.like;

        // transformer en tableau
        stocks = Array.isArray(stocks) ? stocks : [stocks];

        let ipHash = hashIP(req.ip);

        let results = [];

        for (let stockName of stocks) {

          let price = await getPrice(stockName.toUpperCase());

          let stock = await Stock.findOne({ stock: stockName });

          if (!stock) {
            stock = new Stock({
              stock: stockName,
              likes: 0,
              ips: []
            });
          }

          // gérer like unique par IP
          if (like === 'true' && !stock.ips.includes(ipHash)) {
            stock.likes++;
            stock.ips.push(ipHash);
          }

          await stock.save();

          results.push({
            stock: stock.stock,
            price: price,
            likes: stock.likes
          });
        }

        // 1 seul stock
        if (results.length === 1) {
          return res.json({ stockData: results[0] });
        }

        // 2 stocks → rel_likes
        return res.json({
          stockData: [
            {
              stock: results[0].stock,
              price: results[0].price,
              rel_likes: results[0].likes - results[1].likes
            },
            {
              stock: results[1].stock,
              price: results[1].price,
              rel_likes: results[1].likes - results[0].likes
            }
          ]
        });

      } catch (err) {
        res.json({ error: 'error fetching stock data' });
      }

    });

};