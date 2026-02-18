import pg, {type PoolConfig, Pool as PoolType, type QueryResult } from "pg";
import config from "./index.js";
import logger from "./logger.js";

const { Pool } = pg;

const poolConfig: PoolConfig = {
  host: config.postgres.host,
  port: config.postgres.port,
  database: config.postgres.database,
  user: config.postgres.user,
  password: config.postgres.password,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

export default class Postgres {
  private static pool: PoolType | null = null;

  static getPool(): PoolType {
    if (!Postgres.pool) {
      Postgres.pool = new Pool(poolConfig);

      Postgres.pool.on("error", (err) => {
        logger.error("Unexpected PG error", err);
      });
    }
    return Postgres.pool;
  }

  static async  testConnection(): Promise<void> {
    const client = await Postgres.getPool().connect();
    try {
      const result = await client.query("SELECT NOW()");
      logger.info(`PG connected successfully at ${result.rows[0].now}`);
    } finally {
      client.release();
    }
  }

  async query<T extends pg.QueryResultRow = any>(
    text: string,
    params?: any[]
  ): Promise<QueryResult<T>> {
    const pool = Postgres.getPool();
    const start = Date.now();

    try {
      const result = await pool.query<T>(text, params);
      const duration = Date.now() - start;

      logger.debug("Executed query", {
        text,
        duration,
        rows: result.rowCount,
      });

      return result;
    } catch (error: any) {
      logger.error("Query error:", {
        text,
        error: error.message,
      });
      throw error;
    }
  }

  static async close(): Promise<void> {
    if (Postgres.pool) {
      await Postgres.pool.end();
      Postgres.pool = null;
      logger.info("PG pool closed!");
    }
  }
}
