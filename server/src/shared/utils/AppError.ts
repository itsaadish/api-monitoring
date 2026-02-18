export class AppError extends Error {
    statusCode: number;
    errors: null;
    isOperational: boolean;
    constructor(message: string, statusCode = 500, errors = null) {
        super(message);
        this.statusCode = statusCode;
        this.errors = errors;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor)
    }
}
