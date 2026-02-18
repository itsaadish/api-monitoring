import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { errorHandler } from './shared/middlewares/errorHandler.js'
import logger from './shared/config/logger.js'
import type { NextFunction,Request,Response } from 'express'
import ResponseFormatter from './shared/utils/responseFormatter.js'
import MongoConnection from './shared/config/mongodb.js'
import Postgres from './shared/config/postgres.js'
import { rabbitMq } from './shared/config/rabbitmq.js'
import config from './shared/config/index.js'
const app = express()

app.use(helmet())
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use((req: Request, res: Response, next: NextFunction) => {
    logger.info(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.headers['user-agent']
    });
    next()
})
app.use('/health',(req,res)=>{
    res.status(200).json(ResponseFormatter.success(
        {
                service: 'API Hit Monitoring System',
                version: '1.0.0',
                endpoints: {
                    health: '/health',
                    auth: '/api/auth',
                    ingest: '/api/hit',
                    analytics: '/api/analytics',
                }
            },
            'API Hit Monitoring Service'
    )
)
})
/**
 * 404 Handler
 */
app.use((req:Request, res:Response) => {
    res.status(404).json(ResponseFormatter.error("Endpoint not found", 404))
})
app.use(errorHandler)


async function initializeConnection() {
    try {
        logger.info("Initializing database connections...");

        // Connect to MongoDB;
        await MongoConnection.connect();

        // Connect to PG;
        await Postgres.testConnection();

        // Connect to RabbitMQ;
        await rabbitMq.connect();

        logger.info("All connections established successfully");
    } catch (error) {
        logger.error("Failed to initialize connections:", error);
        throw error;
    }
}

async function startServer() {
    try {
        await initializeConnection();

        const server = app.listen(config.port, () => {
            logger.info(`Server started on port ${config.port}`);
            logger.info(`Environment: ${config.node_env}`);
            logger.info(`API available at: http://localhost:${config.port}`);
        });


        const gracefulShutdown = async (signal:string) => {
            logger.info(`${signal} received, shutting down gracefully...`);

            server.close(async () => {
                logger.info("HTTP server closed");

                try {
                    await MongoConnection.disconnect();
                    await Postgres.close();
                    await rabbitMq.close();
                    logger.info('All connections closed, exiting process');
                    process.exit(0);
                } catch (error) {
                    logger.error('Error during shutdown:', error);
                    process.exit(1);
                }
            })

            setTimeout(() => {
                logger.error("Forced shutdown")
                process.exit(1);
            }, 10000);

        }

        process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
        process.on("SIGINT", () => gracefulShutdown("SIGINT"));

        // Handle uncaught exceptions
        process.on('uncaughtException', (error) => {
            logger.error('Uncaught Exception:', error);
            gracefulShutdown('uncaughtException');
        });

        process.on('unhandledRejection', (reason, promise) => {
            logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
            gracefulShutdown('unhandledRejection');
        });

    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
}

startServer()