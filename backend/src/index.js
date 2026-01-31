import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rulesRouter from './routes/rules.js';
import cacheRouter from './routes/cache.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: true }));
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    message: 'PV Heating Rules API',
    docs: {
      health: '/api/health',
      rules: '/api/rules',
      cache: '/api/cache/station/:stationCode',
    },
  });
});

app.use('/api/rules', rulesRouter);
app.use('/api/cache', cacheRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
