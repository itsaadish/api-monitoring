import logger from "./logger.js"
import config from "./index.js"
import mongoose from "mongoose"

export default class MongoConnection {

    private static connection: mongoose.Connection | null = null

    static async connect(){
        try {
            if(!MongoConnection.connection){
            await mongoose.connect(config.mongo.uri, {
                dbName: config.mongo.dbName
            })

            MongoConnection.connection = mongoose.connection

            MongoConnection.connection = mongoose.connection;

            logger.info(`MongoDB connected: ${config.mongo.uri}`);

            MongoConnection.connection.on("error", err => {
                logger.error("MongoDB connection error", err)
            })

            MongoConnection.connection.on("disconnected", () => {
                logger.error("MongoDB Disconnected")
            })

            return MongoConnection.connection

        }
        } catch (error) {
            logger.error('Failed to connect to MongoDB:', error);
            throw error;
        }
    }

    /**
     * This helps to disconnet the active mongodb connection
     */
    async disconnect() {
        try {
            if (MongoConnection.connection) {
                await mongoose.disconnect();
                MongoConnection.connection = null;
                logger.info("Mongodb disconnected!")
            }
        } catch (error) {
            logger.error('Failed to disconnect to MongoDB:', error);
            throw error;
        }
    }

    /**
     * Get the active connection
     * @returns {mongoose.Connection}
     */
    getConnection() {
        return MongoConnection.connection;
    }
}