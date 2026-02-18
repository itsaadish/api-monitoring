import config from "./index.js";
import logger from "./logger.js";
import amqplib,{type ChannelModel, type Channel} from "amqplib"


class RabbitMq{
    private connection:ChannelModel | null, private channel:Channel | null,private connecting:Boolean
    constructor(){
        this.connection = null
        this.channel = null
        this.connecting = false
    }

    async connect(){
        if(this.channel){
            return this.channel
        }

        if(this.connecting){
            await new Promise((resolve) => {
                const checkInterval = setInterval(() => {
                    if (!this.connecting) {
                        clearInterval(checkInterval);
                        resolve(undefined)
                    }
                }, 100)
            })
            return this.channel
        }

        try {
            this.connecting = true
            logger.info("Connecting to RabbitMQ", config.rabbitmq.url)
            this.connection = await amqplib.connect(config.rabbitmq.url)
            this.channel = await this.connection.createChannel()
            // Creating key | Queue name
            const dlqName = `${config.rabbitmq.queue}.dlq` // api_hits | api_hits.dlq
            await this.channel.assertQueue(dlqName, {
                durable: true
            })

            // Normal Queue 
            await this.channel.assertQueue(config.rabbitmq.queue, {
                durable: true,
                arguments: {
                    "x-dead-letter-exchange": "",
                    "x-dead-letter-routing-key": dlqName
                }
            })

            logger.info("RabbitMQ connected, queue:", config.rabbitmq.queue)

            this.connection.on("close", () => {
                logger.warn('RabbitMQ connection closed');
                this.connection = null;
                this.channel = null;
            })

            this.connection.on("error", (err) => {
                logger.error('RabbitMQ connection err', err);
                this.connection = null;
                this.channel = null;
            })

            this.connecting = false;
            return this.channel
        } catch (error) {
            this.connecting = false;
            logger.error("Failed to connect to RabbitMQ", error)
            throw error
        }
    }

    getChannel() {
        return this.channel;
    }


    getStatus() {
        if (!this.connection || !this.channel) return "disconnected";
        if (this.connection && (this.connection as any).closing) return "closing";
        return "connected"
    }

    async close() {
        try {
            if (this.channel) {
                await this.channel.close();
                this.channel = null;
            }
            if (this.connection) {
                await this.connection.close();
                this.connection = null;
            }

            logger.info("RabbitMQ connection closed")
        } catch (error) {
            logger.error("Error in closing RabbitMQ connection:", error)
        }
    }
}

export const rabbitMq = new RabbitMq()