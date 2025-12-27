import * as http from "http";
import * as fs from "fs";
import * as path from "path";

const PORT = 3000;

const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET");

  if (req.url === "/" || req.url === "/dashboard.html") {
    const filePath = path.join(__dirname, "../demo/dashboard.html");
    fs.readFile(filePath, "utf-8", (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end("Dashboard not found");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(data);
    });
  } else if (req.url === "/results.json") {
    const filePath = path.join(__dirname, "../../output/results.json");
    fs.readFile(filePath, "utf-8", (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end(JSON.stringify({ error: "Results not found. Run 'npm run demo' first." }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`\n╔════════════════════════════════════════════════════════════╗`);
  console.log(`║     🌐 INVOICE MEMORY AGENT DASHBOARD                      ║`);
  console.log(`╚════════════════════════════════════════════════════════════╝\n`);
  console.log(`📊 Dashboard running at: http://localhost:${PORT}`);
  console.log(`📂 Open in browser to view results\n`);
  console.log(`Press Ctrl+C to stop\n`);
});
