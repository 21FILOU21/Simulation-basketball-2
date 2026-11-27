import { createAppServer, DEFAULT_DATA_FILE } from './server.js';

const port = Number(process.env.PORT ?? 3000);
const dataFile = process.env.BASKETBALL_DATA_FILE ?? DEFAULT_DATA_FILE;

const server = createAppServer({ dataFile });
server.on('error', (err) => {
  console.error(`Impossible de démarrer le serveur sur le port ${port} : ${err.message}`);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Simulation-basketball : http://localhost:${port}`);
  console.log(`Fichier de données : ${dataFile}`);
});
